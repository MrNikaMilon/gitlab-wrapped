# GitLab Wrapped

Turn a year of GitLab activity into a standalone HTML report with a contribution calendar, merge request stats, five top repositories and local PNG cards. Requires Node.js 22+ and uses only built-in modules.

## Try the demo

```sh
node wrapped.mjs --demo --out demo.html
```

Open `reports/demo.html` in your browser to play the story. On the final screen, swipe between four card styles, choose a color and save a PNG. **You vs last year** compares your activity through the same date in both years using the available GitLab history.

## Use your GitLab data

Set `GITLAB_TOKEN` in your shell to a token with read access to the GitLab API, then run:

```sh
node wrapped.mjs --url https://gitlab.example.com --year 2026
```

The report is saved in `reports/gitlab-wrapped-2026.html`. Use `--help` for display name, time zone and output options. You can also set `GITLAB_URL` for repeated runs. Repository names show only the repository name, without the GitLab group or project path. A filename passed with `--out` is also saved inside `reports/`.

Repository rankings use commit counts from your recorded pushes. Counts depend on available event history and can include commits by other authors or repeated pushes. The HTML includes repository names.
