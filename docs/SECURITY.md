# Security

- Never commit or log private keys, seed phrases, mnemonics, authorization headers, or provider secrets.
- M0 contains no signer implementation and asks for no wallet funding.
- Structured logging redacts common secret fields.
- Research services and future execution services remain separate processes and permission boundaries.
- Development defaults are local-only and are not production credentials.
- Production secrets must come from a secret manager, never source control.
