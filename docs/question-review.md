# Question review

## Summary

- **Questions checked:** 330
- **Questions changed:** 1 (key points of `software-engineering-knowledge-13`)
- **Left as they were:** 329
- **Rows with a source:** 50. The other 280 were judged from general knowledge and are marked "not checked against a source".

## Changes for each role

| Role | Checked | Text changed | Key points changed | Total changed |
|---|---:|---:|---:|---:|
| Opening (general) | 6 | 0 | 0 | 0 |
| Behaviour (general) | 24 | 0 | 0 | 0 |
| Software engineering | 30 | 0 | 1 | 1 |
| UI/UX design | 30 | 0 | 0 | 0 |
| Business | 30 | 0 | 0 | 0 |
| Accounting and finance | 30 | 0 | 0 | 0 |
| Customer support | 30 | 0 | 0 | 0 |
| Data analyst | 30 | 0 | 0 | 0 |
| Human resources | 30 | 0 | 0 | 0 |
| Marketing | 30 | 0 | 0 | 0 |
| Project management | 30 | 0 | 0 | 0 |
| Sales | 30 | 0 | 0 | 0 |
| **Total** | **330** | **0** | **1** | **1** |

## Example of a change

### `software-engineering-knowledge-13`: How do you keep passwords safe in an application?

- **Before:** never store plain text; a slow hash such as bcrypt; a salt for each password; HTTPS
- **After:** never store plain text; a slow password hash such as Argon2id or bcrypt; a unique salt for each password; HTTPS
- **Reason:** OWASP's current advice puts Argon2id first and keeps bcrypt mainly for older systems.
- **Source:** [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
