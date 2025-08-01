// solvePolynomial.js
const fs = require('fs').promises; 

/**
 * Reads and parses a JSON file.
 * @param {string} filePath - The path to the JSON file.
 * @returns {Promise<object>} A promise that resolves with the parsed JSON data.
 * @throws {Error} If the file cannot be read or parsed.
 */
async function readInputFromFile(filePath) {
    try {
        const data = await fs.readFile(filePath, 'utf8'); 
        return JSON.parse(data); 
    } catch (error) {
        
        console.error(`Error reading or parsing the JSON file "${filePath}": ${error.message}`);
        throw new Error(`Failed to process file: ${filePath}`);
    }
}

/**
 * Decodes a base-encoded string value to a BigInt by manual digit-by-digit conversion.
 * This is a more robust fallback if BigInt(string, radix) has issues in a specific environment.
 * @param {string} valueString - The string representation of the number in the given base.
 * @param {number} base - The base of the number (e.g., 2, 10, 16).
 * @returns {bigint} The decoded number as a BigInt.
 * @throws {Error} If the decoding fails (e.g., invalid characters for the base).
 */
function decodeYValue(valueString, base) {
    let result = 0n; 
    let power = 1n;  

    
    const chars = '0123456789abcdefghijklmnopqrstuvwxyz';

    
    for (let i = valueString.length - 1; i >= 0; i--) {
        const char = valueString[i].toLowerCase(); 
        const digitValue = BigInt(chars.indexOf(char)); 

        
        if (digitValue >= BigInt(base) || digitValue === -1n) {
            throw new Error(`Invalid digit '${valueString[i]}' for base ${base} in value "${valueString}"`);
        }

        
        result += digitValue * power;

        
        power *= BigInt(base);
    }

    return result;
}


/**
 * Calculates the constant term (C) of a polynomial using Lagrange Interpolation at x=0.
 * The polynomial is determined by 'k' points.
 * @param {Array<{x: number, y: bigint}>} points - An array of {x, y} objects. 'x' is a number, 'y' is a BigInt.
 * @param {number} k - The minimum number of roots required (degree + 1).
 * @returns {bigint} The calculated constant term C as a BigInt.
 * @throws {Error} If not enough points are provided or if duplicate x-values are found.
 */
function findConstantTerm(points, k) {
    let C = 0n; // Initialize the constant term as a BigInt

    // Check if we have enough points to determine the polynomial
    if (points.length < k) {
        throw new Error(`Not enough points provided. Expected at least ${k}, got ${points.length}.`);
    }

    // Select the first 'k' points for interpolation.
    // Sorting by x-value is good practice for consistency, though not mathematically required for Lagrange.
    const selectedPoints = points.slice(0, k).sort((a, b) => a.x - b.x);

    // Iterate through each selected point (x_j, y_j)
    for (let j = 0; j < k; j++) {
        const xj = BigInt(selectedPoints[j].x); // Convert x_j to BigInt for calculations
        const yj = selectedPoints[j].y;         // y_j is already a BigInt

        let Lj_0_numerator = 1n;   // Product of (0 - x_i) for the numerator of L_j(0)
        let Lj_0_denominator = 1n; // Product of (x_j - x_i) for the denominator of L_j(0)

        // Calculate the products for L_j(0)
        for (let i = 0; i < k; i++) {
            if (i !== j) { // Exclude the j-th term in the product
                const xi = BigInt(selectedPoints[i].x); // Convert x_i to BigInt

                // Numerator term: (0 - x_i) = -x_i
                Lj_0_numerator *= (-xi);

                // Denominator term: (x_j - x_i)
                const denomTerm = (xj - xi);
                if (denomTerm === 0n) {
                    // This indicates duplicate x-values, which means the points are not unique
                    // or the polynomial is not uniquely defined by these points.
                    throw new new Error(`Division by zero encountered. Duplicate X values detected for points x=${selectedPoints[j].x} and x=${selectedPoints[i].x}.`);
                }
                Lj_0_denominator *= denomTerm;
            }
        }
        
        // Final check for division by zero, though the inner loop should catch duplicate x's
        if (Lj_0_denominator === 0n) {
            throw new Error("Unexpected zero denominator for Lj(0) calculation. This should not happen with unique x values.");
        }

        // Add the contribution of the current point to the constant term C.
        // (y_j * Numerator_Product) / Denominator_Product
        // BigInt division automatically truncates towards zero.
        C += (yj * Lj_0_numerator) / Lj_0_denominator;
    }

    return C;
}

/**
 * Main function to process test cases provided as command-line arguments.
 * Iterates through each file, decodes points, and calculates the constant term.
 */
async function main() {
    const filePaths = process.argv.slice(2); 

    if (filePaths.length === 0) {
        console.error("Usage: node solvePolynomial.js <path_to_testcase1.json> [path_to_testcase2.json ...]");
        process.exit(1); 
    }

    for (const filePath of filePaths) {
        console.log(`\n--- Processing ${filePath} ---`);
        try {
            const jsonData = await readInputFromFile(filePath); 

            const n = jsonData.keys.n; 
            const k = jsonData.keys.k; 

            console.log(`n: ${n}, k: ${k}`);

            const points = [];
            for (const key in jsonData) {
                if (key !== "keys") {
                    const x = parseInt(key, 10); 
                    const base = parseInt(jsonData[key].base, 10);
                    const valueString = jsonData[key].value; 

                    try {
                        // Use the new, more explicit decodeYValue
                        const y = decodeYValue(valueString, base); 
                        points.push({ x: x, y: y }); 
                    } catch (error) {
                        console.error(`Skipping point (x=${x}) in ${filePath} due to decoding error: ${error.message}`);
                    }
                }
            }

            console.log("\nDecoded Points (x, y) for this test case:");
            points.forEach(p => console.log(`x: ${p.x}, y: ${p.y}n`)); // Added 'n' for clarity in print

            try {
                const constantTerm = findConstantTerm(points, k); 
                console.log(`\nThe Secret (Constant Term C) for ${filePath}: ${constantTerm}`);
            } catch (error) {
                console.error(`\nError calculating the constant term for ${filePath}: ${error.message}`);
            }
        } catch (error) {
            console.error(error.message); 
        }
    }
}

main();