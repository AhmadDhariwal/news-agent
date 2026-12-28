# Progress

Read this first when you continue the work.

| Milestone | State |
| --- | --- |
| 1 Foundation | Written. Schema, migrations and setup are tested. **Not verified: Compose, the image build and the `n8n execute` proof, because Docker is not installed on this laptop.** |
| 2 Collector | Started: text, URL and date cleaning are tested. Feeds were checked from the laptop. |
| 3 AI Editor | Not started |
| 4 Publisher | Started: edition timing is tested |
| 5 Reliability | Not started |
| 6 Cloud container | `scripts/cloud-run.js` is written, not run |

## Next steps

1. After Docker is installed, run the smoke proof in `tests/fixtures/smoke` before trusting anything built on n8n.
2. Test Al Jazeera, The Hindu and Indian Express from the container. This laptop's network resets those connections.
