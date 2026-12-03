// Every address that changes between networks, chosen at build time:
//   cargo build-bpf                         Devnet (default, programs/net/devnet.rs)
//   cargo build-bpf --features rehearsal    the mainnet rehearsal on Devnet (programs/net/rehearsal.rs)
//   cargo build-bpf --features mainnet      mainnet (programs/net/mainnet.rs)
// The files are written by launch/netgen.py from a JSON list of addresses.
#[cfg(all(feature = "mainnet", feature = "rehearsal"))]
compile_error!("choose one network: mainnet or rehearsal");
#[cfg(feature = "mainnet")]
include!("mainnet.rs");
#[cfg(all(feature = "rehearsal", not(feature = "mainnet")))]
include!("rehearsal.rs");
#[cfg(not(any(feature = "mainnet", feature = "rehearsal")))]
include!("devnet.rs");
