import { JUPITER_V6_PROGRAM_ID } from "@lattice/contracts";

export const jupiterV6SwapFixture = {
  programId: JUPITER_V6_PROGRAM_ID,
  signature:
    "mP7FuCbPJUQ8jbu5VeNLvHstYfpt9j3ExWF2yUsRH3wCxtLM6CGL7nA9YFyhqj3swrGinhg2ntYmuhi86jt2eLm",
  slot: 323_920_368,
  eventIndex: 2,
  instructionIndex: 4,
  chainTimestamp: "2026-09-09T12:00:00.000Z",
  event: {
    amm: "swapFpHZwjELNnjvThjajtiVmkz3yPQEHjLtka2fwHW",
    inputMint: "So11111111111111111111111111111111111111112",
    inputAmount: 50_000_000n,
    outputMint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    outputAmount: 29_666_093_455n,
  },
} as const;

export const jupiterV6SwapEventCpiBase64 =
  "5EWlLlHLmh1Axs3oJghx4g0MwfY3UQ14pBL8F8+Yb5nOw+eIhDF1ltKoTBTiVlU1BpuIV/6rgYT7aH9jRhjANdrEOdwa6ztVmKDwAAAAAAGA8PoCAAAAALwHxW5grT0/F3OC6sZUj7of0yz9kMoCs+fPoYX9znOYj6k86AYAAAA=";

export const jupiterV6SwapEventCpiBase58 =
  "QMqFu4fYGGeUEysFnenhAvDLCKNGaTZeKQ9d8hLNvSocWBbvzxEjjxku3g1VXJ86SFDo2UDAwXZaS6PM4F6SvfkgMpJ9pWTxLZQfFkfkR7pVd7bPsfbTrQiANtXhCeHVDhbHsaihtxDtWvBdJvuXiMLDvjcsJceaD64LLzkUp1THD9Z";

export const jupiterV6SwapTransactionFixture = {
  signature: jupiterV6SwapFixture.signature,
  slot: jupiterV6SwapFixture.slot,
  err: null,
  blockTime: 1_757_419_200,
  innerInstructions: [
    {
      programId: "ComputeBudget111111111111111111111111111111",
      instructionIndex: 0,
      data: "AQ==",
    },
    {
      programId: JUPITER_V6_PROGRAM_ID,
      instructionIndex: jupiterV6SwapFixture.instructionIndex,
      data: jupiterV6SwapEventCpiBase64,
    },
  ],
} as const;
