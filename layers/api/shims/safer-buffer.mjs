// Shim do pacote `safer-buffer` para Cloudflare Workers (preset cloudflare_module).
// O original itera o módulo `buffer` com `hasOwnProperty`, que não existe no namespace do
// workerd. O iconv-lite (usado pelo mysql2) só precisa do Buffer, que o nodejs_compat oferece.
import { Buffer } from 'node:buffer'

export { Buffer }
export default { Buffer }
