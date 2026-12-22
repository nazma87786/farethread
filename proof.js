import { encodeAttestation } from '@primuslabs/zktls-core-sdk/dist/utils.js';
import { PADO_ADDRESS } from '@primuslabs/zktls-core-sdk/dist/config/env.js';
import { utils } from 'ethers';
export function verify(a) {
  return (
    utils
      .recoverAddress(encodeAttestation(a), a.signatures[0])
      .toLowerCase() === PADO_ADDRESS.toLowerCase()
  );
}
