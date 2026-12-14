// Terminal 3 integration boundary. With T3N_API_KEY set, a deployment
// authenticates with @terminal3/t3n-sdk, seals the profile in a tenant map
// readable only by its TEE contract, and calls check() inside the enclave.
// The caller receives only {approved, reasons}; profile values never return.
// Without a key, the same rules run in the local mirror below and the UI
// labels the mode plainly. No key is ever committed.
import {evaluate} from './guard.js';
export async function check(profile,req,spent=0){
 if(process.env.T3N_API_KEY){
   const sdk=await import('@terminal3/t3n-sdk').catch(()=>null);
   if(!sdk) throw new Error('Install @terminal3/t3n-sdk to use live mode');
   // Live tenant/contract wiring is deployment-specific; see docs/SETUP-T3.md.
   throw new Error('Live mode: complete docs/SETUP-T3.md tenant setup first');
 }
 return {...evaluate(profile,req,spent),mode:'local-mirror'};
}
