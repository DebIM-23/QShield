// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IDilithiumVerifier {
    function verify(
        bytes calldata pubKey,
        bytes calldata message,
        bytes calldata signature
    ) external view returns (bool);
}
