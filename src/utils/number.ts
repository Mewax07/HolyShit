/**
 * BigNumber simplifié en TypeScript
 * Permet de faire des calculs précis (ex : 0.1 + 0.2 = 0.3) sans erreurs binaires
 */

let STRICT_MODE = false;

// Limites d'affichage en notation exponentielle
const POSITIVE_EXP_LIMIT = 21;
const NEGATIVE_EXP_LIMIT = -7;

const DP = 20;
const RM = 1;

const MAX_DP = 1e6;
const MAX_POWER = 1e6;

const UNDEFINED = void 0;

// Expression régulière pour vérifier qu'une chaîne est un nombre valide
const NUMERIC_REGEX = /^-?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i;

const CLASS_NAME = "[BigNumber] ";
const ERROR_INVALID = CLASS_NAME + "Invalid number";

/**
 * Interface interne pour la représentation d'un BigNumber
 */
interface BigNumberInstance {
    s: number; // signe (+1 ou -1)
    e: number; // exposant (puissance de 10)
    c: number[]; // coefficients (liste de chiffres)
    plus(value: BigNumberValue): BigNumberInstance;
    minus(value: BigNumberValue): BigNumberInstance;
    times(value: BigNumberValue): BigNumberInstance;
    div(value: BigNumberValue): BigNumberInstance;
    mod(value: BigNumberValue): BigNumberInstance;
    sqrt(value: BigNumberValue): BigNumberInstance;
    cmp(value: BigNumberValue): number;
    eq(value: BigNumberValue): boolean;
    gt(value: BigNumberValue): boolean;
    gte(value: BigNumberValue): boolean;
    lt(value: BigNumberValue): boolean;
    lte(value: BigNumberValue): boolean;
    valueOf(): string;
}

// Type accepté par le constructeur
export type BigNumberValue = string | number | bigint | BigNumberInstance;

// Type du constructeur
export interface BigNumberConstructor {
    new (value: BigNumberValue): BigNumberInstance;
    (value: BigNumberValue): BigNumberInstance; // autoriser sans "new"
    NE: number;
    PE: number;
    DP: number;
    RM: number;
    strict: boolean;
    prototype: BigNumberInstance;
}

/**
 * Prototype qui contiendra toutes les méthodes de l'instance
 */
const BigNumberPrototype: any = {};

/**
 * Constructeur principal de BigNumber
 */
function BigNumberFactory(): BigNumberConstructor {
    function BigNumber(this: BigNumberInstance, n: BigNumberValue) {
        // Autoriser l'appel sans `new`
        if (!(this instanceof BigNumber)) {
            return new (BigNumber as any)(n);
        }

        // Copie si déjà un BigNumber
        if (n instanceof BigNumber) {
            this.s = n.s;
            this.e = n.e;
            this.c = n.c.slice();
        } else {
            // Conversion en chaîne si besoin
            if (typeof n !== "string") {
                if (
                    (BigNumber as any).strict === true &&
                    typeof n !== "bigint"
                ) {
                    throw TypeError(ERROR_INVALID + " value");
                }
                n = n === 0 && 1 / (n as number) < 0 ? "-0" : String(n);
            }
            parseValue(this, n as string);
        }

        this.constructor = BigNumber;
    }

    BigNumber.prototype = BigNumberPrototype;
    (BigNumber as any).NE = NEGATIVE_EXP_LIMIT;
    (BigNumber as any).PE = POSITIVE_EXP_LIMIT;
    (BigNumber as any).DP = DP;
    (BigNumber as any).RM = RM;
    (BigNumber as any).strict = STRICT_MODE;

    return BigNumber as unknown as BigNumberConstructor;
}

/**
 * Convertit une chaîne en représentation interne (signe, exposant, coefficients)
 */
function parseValue(target: BigNumberInstance, input: string): void {
    if (!NUMERIC_REGEX.test(input)) {
        throw Error(ERROR_INVALID);
    }

    // Déterminer le signe
    target.s = input.charAt(0) === "-" ? ((input = input.slice(1)), -1) : 1;

    // Retirer le point décimal si présent
    let decimalIndex = input.indexOf(".");
    if (decimalIndex > -1) input = input.replace(".", "");

    // Gestion notation scientifique (e+/-n)
    let expIndex = input.search(/e/i);
    if (expIndex > 0) {
        if (decimalIndex < 0) decimalIndex = expIndex;
        decimalIndex += Number(input.slice(expIndex + 1));
        input = input.substring(0, expIndex);
    } else if (decimalIndex < 0) {
        decimalIndex = input.length;
    }

    // Supprimer les zéros initiaux
    let start = 0;
    while (start < input.length && input.charAt(start) === "0") start++;

    if (start === input.length) {
        // Nombre = 0
        target.c = [0];
        target.e = 0;
    } else {
        // Supprimer les zéros finaux
        let end = input.length - 1;
        while (end > start && input.charAt(end) === "0") end--;

        target.e = decimalIndex - start - 1;
        target.c = [];

        for (let i = start; i <= end; i++) {
            target.c.push(+input.charAt(i));
        }
    }
}

/**
 * Convertit la représentation interne en chaîne
 */
function stringifyValue(
    x: BigNumberInstance,
    useExponential: boolean,
    isNonZero: boolean
): string {
    let exp = x.e;
    let str = x.c.join("");
    const length = str.length;

    if (useExponential) {
        // Notation scientifique
        str =
            str.charAt(0) +
            (length > 1 ? "." + str.slice(1) : "") +
            (exp < 0 ? "e" : "e+") +
            exp;
    } else if (exp < 0) {
        // Nombre inférieur à 1
        while (++exp) str = "0" + str;
        str = "0." + str;
    } else if (exp > 0) {
        // Nombre supérieur à 1
        if (++exp > length) {
            while (exp-- > length) str += "0";
        } else if (exp < length) {
            str = str.slice(0, exp) + "." + str.slice(exp);
        }
    } else if (length > 1) {
        str = str.charAt(0) + "." + str.slice(1);
    }

    return x.s < 0 && isNonZero ? "-" + str : str;
}

/**
 * Arrondi - NE PAS MODIFIER
 */
function round(x: BigNumberInstance, sd: number, rm?: number, more?: boolean) {
    var xc = x.c;

    if (rm === UNDEFINED) rm = (x.constructor as BigNumberConstructor).RM;
    if (rm !== 0 && rm !== 1 && rm !== 2 && rm !== 3) {
        throw Error("[BigNumber] Invalid rounding mode");
    }

    if (sd < 1) {
        more =
            (rm === 3 && (more || !!xc[0])) ||
            (sd === 0 &&
                ((rm === 1 && xc[0] >= 5) ||
                    (rm === 2 &&
                        (xc[0] > 5 ||
                            (xc[0] === 5 && (more || xc[1] !== UNDEFINED))))));

        xc.length = 1;

        if (more) {
            x.e = x.e - sd + 1;
            xc[0] = 1;
        } else {
            xc[0] = x.e = 0;
        }
    } else if (sd < xc.length) {
        more = !!(
            (rm === 1 && xc[sd] >= 5) ||
            (rm === 2 &&
                (xc[sd] > 5 ||
                    (xc[sd] === 5 &&
                        (more ||
                            xc[sd + 1] !== undefined ||
                            xc[sd - 1] & 1)))) ||
            (rm === 3 && (more || !!xc[0]))
        );

        xc.length = sd;

        if (more) {
            for (; ++xc[--sd] > 9; ) {
                xc[sd] = 0;
                if (sd === 0) {
                    ++x.e;
                    xc.unshift(1);
                    break;
                }
            }
        }

        for (sd = xc.length; !xc[--sd]; ) xc.pop();
    }

    return x;
}

/**
 * Comparaison
 * retourne 1 si la valeur de ce BigNumber est plus grand que la valeur du BigNumber y
 *          0 si les deux valeur sont identique
 *          -1 si la valeur de ce BigNumber est plus petite que la valeur du BigNumber y
 */
BigNumberPrototype.cmp = function (y: BigNumberValue): number {
    const x = this as BigNumberInstance;
    const BigNumberCtor = x.constructor as BigNumberConstructor;
    y = new BigNumberCtor(y);

    const xc = x.c;
    const yc = y.c;

    const signX = x.s;
    const signY = y.s;

    const expX = x.e;
    const expY = y.e;

    // Cas zéro
    if (!xc[0] || !yc[0]) {
        if (!xc[0] && !yc[0]) return 0;
        return !xc[0] ? -signY : signX;
    }

    // Signes différents
    if (signX !== signY) return signX;

    const isNegative = signX < 0;

    // Comparaison exposants
    if (expX !== expY) return expX > expY !== isNegative ? 1 : -1;

    // Comparaison chiffres un à un
    const lenX = xc.length;
    const lenY = yc.length;
    const minLen = Math.min(lenX, lenY);

    for (let i = 0; i < minLen; i++) {
        if (xc[i] !== yc[i]) return xc[i] > yc[i] !== isNegative ? 1 : -1;
    }

    // Comparaison longueurs
    if (lenX === lenY) return 0;
    return lenX > lenY !== isNegative ? 1 : -1;
};

/**
 * Soustraction
 */
BigNumberPrototype.minus = BigNumberPrototype.sub = function (
    y: BigNumberValue
): BigNumberInstance {
    let x = this as BigNumberInstance;
    const BigNumberCtor = x.constructor as BigNumberConstructor;
    let a = x.s;
    let b = (y = new BigNumberCtor(y) as BigNumberInstance).s;

    // Si signes différents → addition
    if (a !== b) {
        y.s = -b;
        return x.plus(y);
    }

    let coeffX = x.c.slice();
    let expX = x.e;
    let coeffY = y.c;
    let expY = y.e;

    // Si un des deux est zéro
    if (!coeffX[0] || !coeffY[0]) {
        if (coeffY[0]) {
            y.s = -b;
        } else if (coeffX[0]) {
            y = new BigNumberCtor(x);
        } else {
            y.s = 1;
        }
        return y;
    }

    // Alignement des exposants
    let swap = false;
    let diffExp = expX - expY;
    if (diffExp) {
        if ((swap = diffExp < 0)) {
            diffExp = -diffExp;
            [coeffX, coeffY] = [coeffY, coeffX];
        } else {
            expY = expX;
        }
        coeffY = Array(diffExp).fill(0).concat(coeffY);
    } else {
        // Comparaison des coefficients pour savoir qui est le plus grand
        for (let i = 0; i < Math.min(coeffX.length, coeffY.length); i++) {
            if (coeffX[i] !== coeffY[i]) {
                swap = coeffX[i] < coeffY[i];
                break;
            }
        }
    }

    // Si inversion
    if (swap) {
        [coeffX, coeffY] = [coeffY, coeffX];
        y.s = -y.s;
    }

    // Compléter les chiffres
    while (coeffX.length < coeffY.length) coeffX.push(0);

    // Soustraction chiffre par chiffre
    for (let i = coeffX.length - 1; i >= 0; i--) {
        coeffX[i] -= coeffY[i] || 0;
        if (coeffX[i] < 0) {
            coeffX[i] += 10;
            coeffX[i - 1]--;
        }
    }

    // Suppression des zéros inutiles
    while (coeffX[0] === 0 && coeffX.length > 1) {
        coeffX.shift();
        expY--;
    }

    y.c = coeffX;
    y.e = expY;

    return y;
};

/**
 * Addition
 */
BigNumberPrototype.plus = BigNumberPrototype.add = function (
    y: BigNumberValue
): BigNumberInstance {
    let x = this as BigNumberInstance;
    const BigNumberCtor = x.constructor as BigNumberConstructor;

    y = new BigNumberCtor(y);

    // Si signes différents → soustraction
    if (x.s !== y.s) {
        y.s = -y.s;
        return x.minus(y);
    }

    let expX = x.e;
    let coeffX = x.c.slice();
    let expY = y.e;
    let coeffY = y.c.slice();

    // Alignement des exposants
    let diffExp = expX - expY;
    if (diffExp > 0) {
        coeffY = Array(diffExp).fill(0).concat(coeffY);
        expY = expX;
    } else if (diffExp < 0) {
        coeffX = Array(-diffExp).fill(0).concat(coeffX);
        expX = expY;
    }

    // Addition chiffre par chiffre
    let carry = 0;
    for (let i = Math.max(coeffX.length, coeffY.length) - 1; i >= 0; i--) {
        let sum = (coeffX[i] || 0) + (coeffY[i] || 0) + carry;
        carry = Math.floor(sum / 10);
        coeffX[i] = sum % 10;
    }

    if (carry) {
        coeffX.unshift(carry);
        expX++;
    }

    y.c = coeffX;
    y.e = expX;
    y.s = x.s;

    return y;
};

/**
 * Multiplication
 */
BigNumberPrototype.times = BigNumberPrototype.mul = function (
    y: BigNumberValue
): BigNumberInstance {
    let x = this as BigNumberInstance;
    const BigNumberCtor = x.constructor as BigNumberConstructor;
    y = new BigNumberCtor(y);

    // Gestion cas multiplication par 0
    if (!x.c[0] || !y.c[0]) {
        x.s = x.s === 0 ? 0 : x.s * y.s;
        x.e = 0;
        x.c = [0];
        return x;
    }

    const xc = x.c.slice();
    const yc = y.c.slice();
    const xcLen = xc.length;
    const ycLen = yc.length;

    let result = new Array(xcLen + ycLen).fill(0);

    for (let i = xcLen - 1; i >= 0; i--) {
        let carry = 0;
        const xi = xc[i];
        for (let j = ycLen - 1; j >= 0; j--) {
            const product = xi * yc[j] + result[i + j + 1] + carry;
            carry = (product / 10) | 0;
            result[i + j + 1] = product % 10;
        }
        result[i] += carry;
    }

    // Retirer les zéros initiaux
    while (result[0] === 0) result.shift();

    x.s *= y.s;
    x.e = x.e + y.e + 1 - result.length;
    x.c = result;

    return x;
};

/**
 * Division (division entière + décimale avec précision)
 * Ici, on utilise une approche longue division similaire à celle donnée,
 * avec contrôle du signe, gestion des cas particuliers.
 */
BigNumberPrototype.div = function (y: BigNumberValue): BigNumberInstance {
    let x = this as BigNumberInstance;
    const BigNumberCtor = x.constructor as BigNumberConstructor;
    let a = x.c,
        b = (y = new BigNumberCtor(y)).c,
        k = x.s == y.s ? 1 : -1,
        dp = BigNumberCtor.DP;

    if (dp !== ~~dp || dp < 0 || dp > MAX_DP) {
        throw Error("[BigNumber] Invalid decimal places");
    }

    if (!b[0]) {
        throw Error("[BigNumber] Division by zero");
    }

    if (!a[0]) {
        y.s = k;
        y.c = [(y.e = 0)];
        return y;
    }

    var bl,
        bt,
        n,
        cmp,
        ri,
        bz = b.slice(),
        ai = (bl = b.length),
        al = a.length,
        r = a.slice(0, bl),
        rl = r.length,
        q = y,
        qc = (q.c = []),
        qi = 0,
        p = dp + (q.e = x.e - y.e) + 1;

    q.s = k;
    k = p < 0 ? 0 : p;

    bz.unshift(0);

    for (; rl++ < bl; ) r.push(0);

    do {
        for (n = 0; n < 10; n++) {
            if (bl != (rl = r.length)) {
                cmp = bl > rl ? 1 : -1;
            } else {
                for (ri = -1, cmp = 0; ++ri < bl; ) {
                    if (b[ri] != r[ri]) {
                        cmp = b[ri] > r[ri] ? 1 : -1;
                        break;
                    }
                }
            }

            if (cmp < 0) {
                for (bt = rl == bl ? b : bz; rl; ) {
                    if (r[--rl] < bt[rl]) {
                        ri = rl;
                        for (; ri && !r[--ri]; ) r[ri] = 9;
                        --r[ri];
                        r[rl] += 10;
                    }
                    r[rl] -= bt[rl];
                }

                for (; !r[0]; ) r.shift();
            } else {
                break;
            }
        }

        (qc as any)[qi++] = cmp ? n : ++n;

        // Update the remainder.
        if (r[0] && cmp) r[rl] = a[ai] || 0;
        else r = [a[ai]];
    } while ((ai++ < al || r[0] !== UNDEFINED) && k--);

    if (!qc[0] && qi != 1) {
        qc.shift();
        q.e--;
        p--;
    }

    if (qi > p) round(q, p, BigNumberCtor.RM, r[0] !== UNDEFINED);

    return q;
};

/**
 * Modulo : x mod y = x - (x div y) * y
 */
BigNumberPrototype.mod = function (y: BigNumberValue): BigNumberInstance {
    var ygtx;
    let x = this as BigNumberInstance;
    const BigNumberCtor = x.constructor as BigNumberConstructor;
    let a = x.s,
        b = (y = new BigNumberCtor(y)).s;

    if (!y.c[0]) {
        throw Error("[BigNumber] Division by zero");
    }

    x.s = y.s = 1;
    ygtx = y.cmp(x) == 1;
    x.s = a;
    y.s = b;

    if (ygtx) return new BigNumberCtor(x);

    a = BigNumberCtor.DP;
    b = BigNumberCtor.RM;
    BigNumberCtor.DP = BigNumberCtor.RM = 0;
    x = x.div(y);
    BigNumberCtor.DP = a;
    BigNumberCtor.RM = b;

    return this.minus(x.times(y));
};

/**
 * Teste si this est égal à y.
 */
BigNumberPrototype.eq = function (y: BigNumberValue): boolean {
    return this.cmp(y) === 0;
};

/**
 * Teste si this est strictement supérieur à y.
 */
BigNumberPrototype.gt = function (y: BigNumberValue): boolean {
    return this.cmp(y) > 0;
};

/**
 * Teste si this est supérieur ou égal à y.
 */
BigNumberPrototype.gte = function (y: BigNumberValue): boolean {
    return this.cmp(y) > -1;
};

/**
 * Teste si this est strictement inférieur à y.
 */
BigNumberPrototype.lt = function (y: BigNumberValue): boolean {
    return this.cmp(y) < 0;
};

/**
 * Teste si this est inférieur ou égal à y.
 */
BigNumberPrototype.lte = function (y: BigNumberValue): boolean {
    return this.cmp(y) < 1;
};

/**
 * Conversion en string
 */
BigNumberPrototype.valueOf = function (): string {
    const x = this as BigNumberInstance;
    const BigNumber = x.constructor as any;
    if (BigNumber.strict === true) {
        throw Error(CLASS_NAME + "valueOf disallowed");
    }
    return stringifyValue(x, x.e <= BigNumber.NE || x.e >= BigNumber.PE, true);
};

/**
 * Export
 */
export const BigNumber = BigNumberFactory();
export default BigNumber;
