#!/usr/bin/env node
/** URUU is live on zkSync Era. Wrap/curve are not. */
console.log(
  JSON.stringify(
    {
      token: "URUU",
      chain: "zkSync Era",
      chainId: 324,
      address: "0x5B6C9d85465Cc6FFe84039183872239657D90208",
      buy: "https://www.excaliburcrypto.com/buy/uruu",
      wrap: "not-live",
      curve: "calculator-only",
    },
    null,
    2,
  ),
);
