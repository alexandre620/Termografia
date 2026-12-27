
/**
 * Gera um hash SHA-256 seguro para a senha fornecida.
 * @param plainText A senha em texto plano
 * @returns Uma string hexadecimal representando o hash
 */
export async function hashPassword(plainText: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(plainText);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return hashHex;
}

/**
 * Verifica se uma senha corresponde ao hash armazenado.
 * @param plainText A senha fornecida pelo usuário no login
 * @param storedHash O hash armazenado no banco de dados
 */
export async function verifyPassword(plainText: string, storedHash: string): Promise<boolean> {
    const hash = await hashPassword(plainText);
    return hash === storedHash;
}

/**
 * Gera uma senha aleatória segura usando API Crypto do navegador.
 * @param length O comprimento desejado da senha (padrão: 10)
 */
export function generateStrongPassword(length: number = 10): string {
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%&";
    const values = new Uint32Array(length);
    crypto.getRandomValues(values);
    let retVal = "";
    for (let i = 0; i < length; i++) {
        retVal += charset[values[i] % charset.length];
    }
    return retVal;
}
