use primus_bfv::evaluation::BfvEvaluator;
use primus_bfv::{BfvClient, BfvContext, BfvParameters, ErrorDistribution, SecretKeyDistr};
use primus_modulus::BarrettModulus;
use primus_shape::PolyLength;
use rand::rngs::StdRng;

#[cfg(target_arch = "wasm32")]
#[link(wasm_import_module = "farethread")]
unsafe extern "C" {
    fn random_fill(dest: *mut u8, len: usize);
}

#[cfg(target_arch = "wasm32")]
#[unsafe(no_mangle)]
unsafe extern "Rust" fn __getrandom_v03_custom(
    dest: *mut u8,
    len: usize,
) -> Result<(), getrandom::Error> {
    // getrandom provides a writable buffer. The browser fills it using Web Crypto.
    unsafe { random_fill(dest, len) };
    Ok(())
}

const PLAINTEXT_MODULUS: u64 = 65_537;
const MAX_EXPENSE_CENTS: u32 = ((PLAINTEXT_MODULUS - 1) / 3) as u32;

fn context() -> BfvContext {
    // Derived from the upstream functional fixture for this synthetic demo.
    let parameters = BfvParameters::try_coefficients(
        PolyLength::new(32),
        BarrettModulus::new(PLAINTEXT_MODULUS),
        &[1_125_899_906_826_241, 1_125_899_906_629_633].map(BarrettModulus::new),
        SecretKeyDistr::SparseTernary,
        ErrorDistribution::Gaussian {
            standard_deviation: 0.849,
        },
    )
    .expect("valid demo parameters");
    BfvContext::try_new(parameters).expect("valid demo context")
}

#[unsafe(no_mangle)]
pub extern "C" fn aggregate_cents(first: u32, second: u32, third: u32) -> i32 {
    let amounts = [first, second, third];
    if amounts.iter().any(|&amount| amount > MAX_EXPENSE_CENTS) {
        return -1;
    }

    let mut rng: StdRng = rand::make_rng();
    let context = context();
    let mut client = BfvClient::generate(&context, &mut rng);
    let public_key = client.public_key(&mut rng);
    let mut encryptor = context.public_key_encryptor(&public_key).expect("matching demo key");
    let mut plaintext = context.new_plaintext();
    let [mut total, second, third] = amounts.map(|cents| {
        plaintext.as_mut()[0] = u64::from(cents);
        encryptor.encrypt_centered(&plaintext, &mut rng)
    });

    let evaluator = BfvEvaluator::new(&context, 0);
    evaluator.add_assign(&mut total, &second);
    evaluator.add_assign(&mut total, &third);
    client.decrypt(&total).as_ref()[0] as i32
}

#[cfg(test)]
mod tests {
    use super::*;
    use rand::SeedableRng;

    #[test]
    fn fresh_public_key_encryptions_decrypt_to_the_same_input() {
        let context = context();
        let mut rng = StdRng::seed_from_u64(42);
        let mut client = BfvClient::generate(&context, &mut rng);
        let public_key = client.public_key(&mut rng);
        let mut encryptor = context.public_key_encryptor(&public_key).unwrap();
        let mut plaintext = context.new_plaintext();
        plaintext.as_mut()[0] = 1299;
        let first = encryptor.encrypt_centered(&plaintext, &mut rng);
        let second = encryptor.encrypt_centered(&plaintext, &mut rng);
        assert_ne!(first, second);
        assert_eq!(client.decrypt(&first).as_ref(), plaintext.as_ref());
        assert_eq!(client.decrypt(&second).as_ref(), plaintext.as_ref());
    }

    #[test]
    fn decrypts_the_exact_sum_without_wraparound() {
        for _ in 0..10 {
            assert_eq!(aggregate_cents(1299, 4875, 2326), 8500);
            assert_eq!(aggregate_cents(0, 0, 0), 0);
            assert_eq!(aggregate_cents(21845, 21845, 21845), 65535);
        }
        assert_eq!(aggregate_cents(21846, 0, 0), -1);
    }
}
