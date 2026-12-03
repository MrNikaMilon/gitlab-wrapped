import { gitlab } from './gitlab.mjs';
import { parseArgs } from 'node:util';
import { mkdir, writeFile, rename, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { render } from './report.mjs';

const dayMs = 86_400_000;

async function main() {
  const { values } = parseArgs({ options: {
    url: { type: 'string' },
    year: { type: 'string' },
    tz: { type: 'string', default: 'Europe/Moscow' },
    name: { type: 'string' },
    out: { type: 'string' },
    demo: { type: 'boolean' },
    help: { type: 'boolean' },
    // Older releases used these flags to show repository names.
    'repo-names': { type: 'boolean' },
    'project-names': { type: 'boolean' },
  } });
  if (values.help) {
    console.log('node wrapped.mjs [--url https://gitlab.example.com] [--year 2026] [--tz Europe/Moscow]\n  [--name "Display name"] [--out wrapped.html] [--demo]');
    return;
  }
  const formatDay = new Intl.DateTimeFormat('en-CA', {
    timeZone: values.tz, year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const today = formatDay.format(new Date());
  const year = Number(values.year ?? today.slice(0, 4));
  if (!Number.isInteger(year) || year < 2000 || year > Number(today.slice(0, 4))) {
    throw Error('Choose a year between 2000 and the current year.');
  }
  const start = year + '-01-01';
  const end = year + '-12-31';
  const cutoff = today < end ? today : end;
  const dates = bounds => Array.from({ length: 1 + (Date.parse(bounds) - Date.parse(start)) / dayMs },
    (_, index) => new Date(Date.parse(start) + index * dayMs).toISOString().slice(0, 10));
  const calendar = Object.fromEntries(dates(end).map(date => [date, 0]));
  const priorStart = (year - 1) + '-01-01';
  const priorCutoff = (year - 1) + (cutoff.endsWith('-02-29') ? '-02-28' : cutoff.slice(4));
  const priorCalendar = {};
  for (let time = Date.parse(priorStart); time <= Date.parse(priorCutoff); time += dayMs) {
    priorCalendar[new Date(time).toISOString().slice(0, 10)] = 0;
  }
  const priorWeekdays = Array(7).fill(0);
  let priorCommits = 0;
  const mergedMonths = Array(12).fill(0);
  const monthlyCommits = Array(12).fill(0);
  const weekdayCommits = Array(7).fill(0);
  const totals = { opened: 0, merged: 0, pushes: 0, commits: 0, events: 0 };
  const inPeriod = date => date && date >= start && date <= cutoff;
  const repositoryCommits = new Map();
  function add(date, kind, commits = 0, repositoryId) {
    if (date >= priorStart && date <= priorCutoff) {
      priorCalendar[date]++;
      priorCommits += commits;
      priorWeekdays[new Date(date).getUTCDay()] += commits;
      return;
    }
    if (!inPeriod(date)) return;
    calendar[date]++;
    totals[kind]++;
    totals.commits += commits;
    if (kind === 'pushes' && date) monthlyCommits[Number(date.slice(5, 7)) - 1] += commits;
    if (kind === 'pushes' && date) weekdayCommits[new Date(date).getUTCDay()] += commits;
    if (repositoryId != null && commits > 0) {
      repositoryCommits.set(repositoryId, (repositoryCommits.get(repositoryId) ?? 0) + commits);
    }
    if (kind === 'merged') mergedMonths[Number(date.slice(5, 7)) - 1]++;
  }

  const outputDirectory = 'reports';
  await mkdir(outputDirectory, { recursive: true });
  const path = join(outputDirectory, basename(values.out ?? 'gitlab-wrapped-' + year + '.html'));
  let displayName = values.name ?? (values.demo ? 'Alex Volkov' : 'My year');
  let avatarUrl;
  try {
    let api;
    if (values.demo) {
      for (const [index, date] of [...Object.keys(priorCalendar), ...dates(cutoff)].entries()) {
        if ([0, 6].includes(new Date(date).getUTCDay()) || index % 13 === 4) continue;
        const pushes = 1 + (index * 17 % 5);
        const repositoryId = 1 + index % 8;
        for (let push = 0; push < pushes; push++) {
          add(date, 'pushes', 1 + (index + push) % 4, repositoryId);
        }
        if (index % 4 === 1) add(date, 'opened');
        if (index % 5 === 1) add(date, 'merged');
        if (index % 3 === 1) add(date, 'events');
      }
    } else {
      api = gitlab(values.url ?? process.env.GITLAB_URL, process.env.GITLAB_TOKEN);
      const user = await api.get('user');
      displayName = values.name ?? user.name ?? user.username ?? displayName;
      avatarUrl = user.avatar_url;
      const before = new Date(Date.parse(end) + 2 * dayMs).toISOString().slice(0, 10);
      const after = new Date(Date.parse(priorStart) - 2 * dayMs).toISOString().slice(0, 10);
      const filter = { scope: 'created_by_me', order_by: 'updated_at', sort: 'asc' };
      const [events, requests] = await Promise.all([
        api.list('users/' + user.id + '/events', { after, before }),
        api.list('merge_requests', { ...filter, updated_after: after + 'T00:00:00Z' }),
      ]);
      const localDate = timestamp => timestamp ? formatDay.format(new Date(timestamp)) : null;
      for (const event of events) {
        if (event.target_type === 'MergeRequest') continue;
        const action = event.action_name ?? '';
        if (action === 'deleted' && event.push_data) continue;
        const isPush = event.push_data && !['removed', 'deleted'].includes(event.push_data.action);
        if (event.push_data && !isPush) continue;
        add(localDate(event.created_at), isPush ? 'pushes' : 'events',
          isPush ? event.push_data.commit_count ?? 0 : 0, event.project_id);
      }
      for (const mr of requests) {
        add(localDate(mr.created_at), 'opened');
        add(localDate(mr.merged_at), 'merged');
      }
    }

    const ranked = [...repositoryCommits].sort(([idA, a], [idB, b]) => b - a || idA - idB).slice(0, 5);
    const demoNames = ['web', 'api', 'mobile', 'platform', 'design-system', 'analytics', 'infra', 'docs'];
    const topRepositories = await Promise.all(ranked.map(async ([id, commits]) => {
      const details = api ? await api.get('projects/' + id, [403, 404]) : null;
      const fullName = values.demo ? demoNames[id - 1] : details?.path_with_namespace;
      const name = fullName?.split('/').filter(Boolean).at(-1) ?? 'Repository #' + id;
      const languages = api ? await api.get('projects/' + id + '/languages', [403, 404])
        : { JavaScript: 60, TypeScript: 20, Python: 12, CSS: 6, HTML: 2 };
      return { name, commits, languages, stars: details?.star_count ?? (values.demo ? id : null) };
    }));

    let streak = 0;
    let longest = 0;
    const months = Array(12).fill(0);
    for (const [date, count] of Object.entries(calendar)) {
      streak = count ? streak + 1 : 0;
      longest = Math.max(longest, streak);
      months[Number(date.slice(5, 7)) - 1] += count;
    }

    const previous = { year: year - 1, cutoff: priorCutoff, calendar: priorCalendar, commits: priorCommits, weekdays: priorWeekdays };
    const html = render({ previous, year, start, end, cutoff, calendar, totals, months, mergedMonths, monthlyCommits, weekdayCommits, longest, topRepositories,
      tz: values.tz, demo: !!values.demo,
      name: displayName, avatar: avatarUrl });
    const temporary = path + '.' + randomUUID() + '.tmp';
    try {
      await writeFile(temporary, html, { mode: 0o600, flag: 'wx' });
      await rename(temporary, path);
    } finally {
      await rm(temporary, { force: true });
    }
    console.log('Report ready: ' + pathToFileURL(resolve(path)).href);
  } catch (error) {
    throw error;
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
