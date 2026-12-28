#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, Address, Env};

#[contracttype]
enum Key {
    Voter(Address),
    Count(u32, u32),
}

#[contract]
pub struct Voting;

#[contractimpl]
impl Voting {
    pub fn vote(env: Env, voter: Address, candidate: u32) -> bool {
        voter.require_auth();
        let store = env.storage().persistent();
        let record = Key::Voter(voter.clone());
        if store.has(&record) {
            return false;
        }
        let counter = Key::Count(candidate, shard(&env, &voter));
        let current: u64 = store.get(&counter).unwrap_or(0);
        store.set(&record, &candidate);
        store.set(&counter, &(current + 1));
        true
    }

    pub fn total(env: Env, candidate: u32) -> u64 {
        let store = env.storage().persistent();
        (0..SHARDS)
            .map(|i| store.get::<_, u64>(&Key::Count(candidate, i)).unwrap_or(0))
            .sum()
    }
}

#[cfg(feature = "partitioned")]
const SHARDS: u32 = 4;
#[cfg(not(feature = "partitioned"))]
const SHARDS: u32 = 1;

fn shard(env: &Env, voter: &Address) -> u32 {
    use soroban_sdk::xdr::ToXdr;
    let bytes = voter.clone().to_xdr(env);
    u32::from(bytes.last().unwrap()) % SHARDS
}
