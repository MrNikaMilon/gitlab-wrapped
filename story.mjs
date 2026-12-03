import { finale } from './finale.mjs';
import { storyPlayer, intro, commitSlide } from './player.mjs';
const bilingual = (en, ru) => ({ ...en, ru });
export function interactive(report) {
  const format = new Intl.NumberFormat('en-US');
  const label = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' });
  const dateLabel = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const dateLabelRu = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  let length = 0;
  let best = 0;
  let start;
  let range = '';
  let rangeRu = '';
  for (const [date, count] of Object.entries(report.calendar)) {
    weekdays[new Date(date).getUTCDay()] += count;
    if (!count) {
      length = 0;
      continue;
    }
    if (!length) start = date;
    length++;
    if (length > best) {
      best = length;
      range = dateLabel.format(new Date(start)) + ' — ' + dateLabel.format(new Date(date));
      rangeRu = dateLabelRu.format(new Date(start)) + ' — ' + dateLabelRu.format(new Date(date));
    }
  }
  const peakMonth = Math.max(...report.months);
  const weekdayHasCommits = report.weekdayCommits?.some(count => count > 0) ?? false;
  const weekdayCounts = weekdayHasCommits ? report.weekdayCommits : weekdays;
  const peakWeekday = Math.max(...weekdayCounts);
  const month = peakMonth ? label.format(new Date(Date.UTC(report.year, report.months.indexOf(peakMonth)))) : '—';
  const peakIndex = report.months.indexOf(peakMonth);
  const peakCommitCount = report.monthlyCommits?.[peakIndex] ?? 0;
  const monthResultValue = peakCommitCount || peakMonth;
  const monthResultSuffix = peakCommitCount
    ? ' commits in ' + month + '.'
    : ' recorded actions in ' + month + '.';
  const monthNamesRu = ['январе','феврале','марте','апреле','мае','июне','июле','августе','сентябре','октябре','ноябре','декабре'];
  const monthRu = peakMonth && peakIndex >= 0 ? monthNamesRu[peakIndex] : '—';
  const peakCommitCountRu = report.monthlyCommits?.[peakIndex] ?? 0;
  const monthResultValueRu = peakCommitCountRu || peakMonth;
  const ruPlural = (value, words) => {
    const n = Math.abs(value) % 100;
    const last = n % 10;
    return n > 10 && n < 20 ? words[2] : last > 1 && last < 5 ? words[1] : last === 1 ? words[0] : words[2];
  };
  const monthResultSuffixRu = peakCommitCountRu
    ? ' ' + ruPlural(peakCommitCountRu, ['коммит','коммита','коммитов']) + ' в ' + monthRu + '.'
    : ' ' + ruPlural(peakMonth, ['действие','действия','действий']) + ' в ' + monthRu + '.';
  const day = peakWeekday ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekdayCounts.indexOf(peakWeekday)] : '—';
  const weekdayFooter = weekdayHasCommits
    ? format.format(peakWeekday) + ' commits on ' + day + 's. The code just flows.'
    : peakWeekday ? peakWeekday + ' actions on ' + day + 's.' : '';
  const weekdayFooterRu = weekdayHasCommits
    ? format.format(peakWeekday) + ' коммитов по ' + ({Monday:'понедельникам',Tuesday:'вторникам',Wednesday:'средам',Thursday:'четвергам',Friday:'пятницам',Saturday:'субботам',Sunday:'воскресеньям'}[day] ?? '') + '. Код так и льётся.'
    : peakWeekday ? peakWeekday + ' действий по ' + ({Monday:'понедельникам',Tuesday:'вторникам',Wednesday:'средам',Thursday:'четвергам',Friday:'пятницам',Saturday:'субботам',Sunday:'воскресеньям'}[day] ?? '') + '.' : '';
  const data = {
    name: report.name, year: report.year, demo: report.demo, month, day,
    mergedMonths: report.mergedMonths, activity: Object.values(report.calendar),
    offset: (new Date(report.start).getUTCDay() + 6) % 7,
    activeDays: format.format(Object.values(report.calendar).filter(Boolean).length),
    metrics: [
      [format.format(report.totals.merged), 'Merged MRs'],
      [format.format(report.totals.opened), 'Opened MRs'],
      [format.format(report.totals.commits), 'commits'],
      [format.format(best), 'days in a row'],
    ],
  };
  const languages = new Map();
  const measured = report.topRepositories.filter(repo => Object.keys(repo.languages ?? {}).length);
  for (const repo of measured) {
    for (const [language, percent] of Object.entries(repo.languages)) {
      languages.set(language, (languages.get(language) ?? 0) + percent / measured.length);
    }
  }
  const languageRows = [...languages].sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([language, percent]) => [language, Math.round(percent) + '%']);
  const starred = report.topRepositories.filter(repo => repo.stars != null);
  const calendarValues = Object.values(report.calendar);
  const coverTiles = Array.from({ length: 20 }, (_, index) =>
    calendarValues[Math.floor(index * (calendarValues.length - 1) / 19)] ?? 0);
  return `
${finale(report, languageRows)}
${storyPlayer([
  bilingual({ kind: 'cover', label: '', year: report.year, tiles: coverTiles,
    title: 'Your year in code is ready.', footer: 'TAP  →' },
  { label: '', title: 'Твой год в коде готов.', footer: 'НАЖМИ  →' }),
  bilingual(intro(report.name, report.year), { label: '', title: 'Привет, ' + report.name + '.',
    note: 'Ты написал столько кода за год. Давай вспомним, как это было.', footer: 'Итоги ' + report.year + ' года' }),
  bilingual(commitSlide(report.totals.commits, report.start, report.cutoff), { label: 'Всего коммитов', title: '',
    lead: 'У тебя был очень насыщенный год…',
    note: 'Писал, нажимал, выпускал. В среднем ' + (report.totals.commits / (1 + (Date.parse(report.cutoff) - Date.parse(report.start)) / 86400000)).toFixed(1) + ' коммита в день.',
    footer: 'Вот сколько кода вышло' }),
  bilingual({ kind: 'streak', label: 'Longest streak', title: best ? "Consistency is key. You didn’t miss a day for" : "Consistency is key…",
    value: best, blocks: 12, note: best === 1 ? 'day straight.' : 'days straight.', footer: range },
  { label: 'Самая длинная серия', title: best ? 'Регулярность решает. Ты не пропускал ни дня целых' : 'Главное — постоянство…',
    note: best === 1 ? 'день подряд.' : 'дней подряд.', footer: rangeRu }),
  bilingual({ kind: 'weekday', label: 'Peak performance day', title: peakWeekday ? 'We analysed your patterns. One day stood out.' : 'No activity recorded yet.',
    rows: ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map(label => [label, '', label === day]),
    footer: weekdayFooter },
  { label: 'Самый активный день', title: peakWeekday ? 'Мы изучили твою активность. Один день выделился.' : 'Активности пока нет.',
    rows: ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'].map((name, index) => [name, '', peakWeekday > 0 && index === (weekdayCounts.indexOf(peakWeekday) + 6) % 7]),
    footer: weekdayFooterRu }),
  bilingual({ kind: 'merges', label: 'Merge requests', title: 'Opened, reviewed, merged.', value: data.metrics[0][0],
    note: 'merge requests merged.', footer: data.metrics[1][0] + ' opened this year' },
  { label: 'Мёрдж-реквесты', title: 'Открывал, проверял, вливал.', note: 'мёрдж-реквестов влито.', footer: data.metrics[1][0] + ' открыто за год' }),
  bilingual({ kind: 'ranking', layout: 'repositories', label: 'Top repositories', title: 'Where you shipped.',
    rows: report.topRepositories.map(repo => [repo.name, repo.commits + ' commits', false, null, true]),
    footer: report.topRepositories.length ? 'By commits in recorded pushes' : 'No recorded commits' },
  { layout: 'repositories', label: 'Топ репозиториев', title: 'Где шла работа.',
    rows: report.topRepositories.map(repo => [repo.name, format.format(repo.commits) + ' комм.', false, null, true]),
    footer: report.topRepositories.length ? 'По коммитам из push-событий' : 'Коммитов не найдено' }),
  ...(starred.length ? [bilingual({ kind: 'stars', label: 'Stars · top repositories', title: 'They say reach for the stars.',
    titleSequence: ['You collected them.', 'They say reach for the stars...'],
    value: starred.reduce((sum, repo) => sum + repo.stars, 0), note: 'You didn’t reach. You collected.',
    footer: 'Current stars across ' + starred.length + ' ranked repositories' },
  { label: 'Звёзды · топ репозиториев', title: 'Звёзды сами себя не соберут.',
    titleSequence: ['Ты собрал их.', 'Говорят, нужно тянуться к звёздам…'],
    note: 'И вот целая коллекция.', footer: 'Сейчас звёзд у ' + starred.length + ' репозиториев' })] : []),
  ...(languageRows.length ? [bilingual({ kind: 'ranking', layout: 'languages', label: 'Top languages', title: 'These five spoke back.',
    titleSequence: ['Your top tools of choice.', 'You speak many languages...', 'These five spoke back.'],
    rows: languageRows.map(([name, percent], index) => [name, index === 0 ? percent + ' OF CODE' : percent, false, index + 1]), footer: 'Average language share across measured top repositories' },
  { layout: 'languages', label: 'Топ языков', title: 'Эти пять ответили взаимностью.',
    titleSequence: ['Твои главные инструменты.', 'Ты знаешь много языков…', 'Эти пять ответили взаимностью.'],
    rows: languageRows.map(([name, percent], index) => [name, index === 0 ? percent + ' КОДА' : percent, false, index + 1]), footer: 'Средняя доля среди популярных репозиториев' })] : []),
  bilingual({ kind: 'merges', label: 'Push events', title: 'Across the available GitLab history', value: report.totals.pushes, note: 'pushes this year.' },
  { label: 'Push-события', title: 'За всю доступную историю GitLab', note: 'пушей за этот год.' }),
  bilingual({ kind: 'month', label: 'Most productive month', title: 'A moment of pure brilliance.',
    titleSequence: ['A moment of pure brilliance.', 'Every coder has a moment. Yours was'],
    resultName: month, resultValue: monthResultValue, resultSuffix: monthResultSuffix,
    chart: report.months, peakIndex, chartLabels: ['J','F','M','A','M','J','J','A','S','O','N','D'] },
  { label: 'Самый продуктивный месяц', title: 'Момент абсолютного триумфа.',
    titleSequence: ['Момент абсолютного триумфа.', 'У каждого разработчика есть свой момент. Твой —'],
    resultName: monthRu, resultValue: monthResultValueRu, resultSuffix: monthResultSuffixRu,
    chart: report.months, peakIndex, chartLabels: ['Я','Ф','М','А','М','И','И','А','С','О','Н','Д'] })
], report.avatar)}
`;
}
