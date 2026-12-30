# 📚 HB Hub docs

| Page | What's in it |
|---|---|
| [Features](features/index.md) | Everything the site can do: chat, casino, games, notifications, accounts and the admin tools |
| [Setup](setup.md) | Getting the site running, the nightly clean-up and updating the database |
| [Config options](config.md) | The main keys in `hbHubSiteConfig.php` |
| [Project structure](project-structure.md) | The tech stack and what's in each folder |

How to use the site (for its users, not for running it) is in the help docs on the site itself:
[hbhub.noahgajnielsen.dk/docs/](https://hbhub.noahgajnielsen.dk/docs/), from `src/docs/`. A new page goes in
`HBHUB_DOCS_SECTIONS` in `src/assets/php/docs/pages.php`, in `src/sitemap-pages.xml` and in `src/llms.txt` (the site's summary for
AI assistants).

Security problems: see [SECURITY.md](../SECURITY.md) for how to report them privately.

---

[← Back to the project](../README.md)
