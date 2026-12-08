# Safety Trace privacy policy

*Last updated: 8 December 2026*

Safety Trace is a Forge app that runs entirely on Atlassian's platform.

**What it reads.** Jira work items of the projects you open with it (summary, labels, status and
issue links), the Jira permissions of the person using it, and the list of Confluence spaces when a
report is published.

**What it writes, only when a user asks.** The demo project, its work items, issue links and three
issue link types ("Create the SARA demo project"); one Confluence page per "Publish audit report";
one issue link or one test work item for each fix a user accepts and confirms in the Rovo agent.

**What it stores.** Nothing. The app has no database or storage of its own, and it keeps no data
between requests. It does not send any data outside Atlassian's platform: there is no external
server, analytics or third-party service.

**Logs.** The workflow validator writes one line per check to the app's Forge logs, with the work
item key and the result (allowed or refused). Forge logs are kept by Atlassian under its own
retention rules.

**Personal data.** The app does not copy or store personal data. It uses the current user's account
ID only to ask Jira which permissions that user has, at the time of the request.

**Contact.** Open an issue at https://github.com/23092-ctrl/safety-trace/issues.
