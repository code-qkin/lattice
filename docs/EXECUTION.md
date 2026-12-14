# Execution

Execution is intentionally absent from live runtime modes. The domain now contains a pure paper-fill simulator for deterministic testing of quantity, bid/ask selection, fees, and slippage. It does not connect to wallets or providers and cannot sign or broadcast transactions.

When real transactions are eventually introduced, every transaction must follow the master pipeline from signal through risk approval, execution intent, simulation, signing, routing, broadcast, confirmation, and position management. No API route or research component may call a signer directly.

