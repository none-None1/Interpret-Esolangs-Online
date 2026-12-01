/*
 * !!!!!!!! !
 * Interpreter for Interpret Esolangs Online
 *
 * Public Domain / CC0-1.0
 * Created by Yoshifan66 (all lowercase)
 */

function eightplusoneexclamationmarks(program, input) {
    program = String(program ?? "");
    input = String(input ?? "");

    const stack = [0];
    let current = 0;
    let output = "";
    let steps = 0;
    const MAX_STEPS = 1000000;

    function getPosition(n) {
        n = Number(n);
        const index = stack.length - n;

        if (!Number.isInteger(n) || n < 1 || index < 0 || index >= stack.length) {
            throw new Error("Invalid stack position: " + n);
        }

        return index;
    }

    function getValue() {
        return stack[current];
    }

    function push(value) {
        stack.push(value);
        current = stack.length - 1;
    }

    function pop() {
        if (stack.length <= 1) {
            throw new Error("Cannot remove the last stack element.");
        }

        stack.splice(current, 1);
        current = Math.max(0, current - 1);
    }

    function duplicate() {
        stack.splice(current + 1, 0, getValue());
    }

    function findClosing(code, start, open, close) {
        let depth = 1;

        for (let i = start + 1; i < code.length; i++) {
            if (code[i] === open) depth++;
            else if (code[i] === close && --depth === 0) return i;
        }

        throw new Error("Unmatched " + open);
    }

    function findLoopEnd(code, start) {
        let depth = 0;

        for (let i = start + 1; i < code.length; i++) {
            if (code[i] === '"') depth++;
            else if (code[i] === "'") {
                if (depth === 0) throw new Error("Unmatched '");
                if (--depth === 0) return i;
            }
        }

        throw new Error('Unmatched "');
    }

    function findLoopStart(code, end) {
        let depth = 0;

        for (let i = end - 1; i >= 0; i--) {
            if (code[i] === "'") depth++;
            else if (code[i] === '"') {
                if (depth === 0) return i;
                depth--;
            }
        }

        throw new Error("Unmatched loop ending.");
    }

    // Finds the / and . belonging to the current conditional.
    // Nested conditionals are skipped.
    function findConditionalSeparators(code, start) {
        let parentheses = 0;
        let angleBrackets = 0;
        let conditionalDepth = 1;
        let slash = -1;

        for (let i = start + 1; i < code.length; i++) {
            const c = code[i];

            if (c === "(") {
                parentheses++;
                continue;
            }

            if (c === ")") {
                parentheses--;
                continue;
            }

            if (c === "<") {
                angleBrackets++;
                continue;
            }

            if (c === ">" && angleBrackets > 0) {
                angleBrackets--;
                continue;
            }

            if (parentheses !== 0 || angleBrackets !== 0) {
                continue;
            }

            if (c === ":") {
                conditionalDepth++;
                continue;
            }

            if (c === "/") {
                if (conditionalDepth === 1 && slash === -1) {
                    slash = i;
                }
                continue;
            }

            if (c === ".") {
                if (conditionalDepth > 1) {
                    conditionalDepth--;
                } else if (conditionalDepth === 1 && slash !== -1) {
                    return {
                        slash,
                        separator: i
                    };
                }
            }
        }

        if (slash === -1) {
            throw new Error("Missing / in conditional.");
        }

        throw new Error("Missing . in conditional.");
    }

    function evaluateExpression(expression) {
        const source = expression.trim();
        if (!source) return "";

        const tokens = source.match(/《\d+》|(?:\d+(?:\.\d*)?|\.\d+)|[()+\-*/%^]/g);

        if (!tokens || tokens.join("") !== source.replace(/\s/g, "")) {
            return null;
        }

        let at = 0;
        const peek = () => tokens[at];
        const take = () => tokens[at++];

        function primary() {
            const token = take();

            if (token === "+") return primary();
            if (token === "-") return -primary();

            if (token === "(") {
                const value = addSub();

                if (take() !== ")") {
                    throw new Error("Missing ) in expression.");
                }

                return value;
            }

            if (token && token.startsWith("《")) {
                const n = Number(token.slice(1, -1));
                const value = Number(stack[getPosition(n)]);

                if (!Number.isFinite(value)) {
                    throw new Error("Stack value is not numeric: " + n);
                }

                return value;
            }

            const value = Number(token);

            if (!Number.isFinite(value)) {
                throw new Error("Invalid number.");
            }

            return value;
        }

        function power() {
            const left = primary();

            return peek() === "^"
                ? (take(), Math.pow(left, power()))
                : left;
        }

        function multiply() {
            let value = power();

            while (["*", "/", "%"].includes(peek())) {
                const op = take();
                const right = power();

                if (op === "*") value *= right;
                else if (op === "/") value /= right;
                else value %= right;
            }

            return value;
        }

        function addSub() {
            let value = multiply();

            while (peek() === "+" || peek() === "-") {
                const op = take();
                const right = multiply();

                value = op === "+" ? value + right : value - right;
            }

            return value;
        }

        const result = addSub();

        if (at !== tokens.length) {
            throw new Error("Invalid expression: " + source);
        }

        return result;
    }

    function parseValue(code, start) {
        const end = findClosing(code, start, "(", ")");
        const content = code.slice(start + 1, end);

        const value = evaluateExpression(content);

        return {
            value: value === null
                ? content.replace(/\\([nrt\\])/g, (_, character) => {
                    switch (character) {
                        case "n": return "\n";
                        case "r": return "\r";
                        case "t": return "\t";
                        case "\\": return "\\";
                    }
                })
                : value,
            end: end + 1
        };
    }

    function sameValue(left, right) {
        if (typeof left === "number" || typeof right === "number") {
            const a = Number(left);
            const b = Number(right);

            if (Number.isFinite(a) && Number.isFinite(b)) {
                return a === b;
            }
        }

        return String(left) === String(right);
    }

    function parseExpected(text) {
        const value = evaluateExpression(text);
        return value === null ? text.trim() : value;
    }

    function execute(code) {
        let pc = 0;

        while (pc < code.length) {
            if (++steps > MAX_STEPS) {
                throw new Error("Maximum execution steps exceeded.");
            }

            const c = code[pc];

            if (/\s/.test(c)) {
                pc++;
                continue;
            }

            if (c === "!") {
                const match = code.slice(pc + 1).match(/^\s*(《\d+》|-?(?:\d+(?:\.\d*)?|\.\d+))?/);
                const operand = match && match[1];

                const amount = operand
                    ? (operand.startsWith("《")
                        ? Number(stack[getPosition(operand.slice(1, -1))])
                        : Number(operand))
                    : 1;

                const value = Number(getValue());

                if (!Number.isFinite(value) || !Number.isFinite(amount)) {
                    throw new Error("! requires numeric values.");
                }

                stack[current] = value + amount;
                pc += (match ? match[0].length : 0) + 1;
                continue;
            }

            if (c === "?") {
                const match = code.slice(pc + 1).match(/^\s*(《\d+》|-?(?:\d+(?:\.\d*)?|\.\d+))?/);
                const operand = match && match[1];

                const amount = operand
                    ? (operand.startsWith("《")
                        ? Number(stack[getPosition(operand.slice(1, -1))])
                        : Number(operand))
                    : 1;

                const value = Number(getValue());

                if (!Number.isFinite(value) || !Number.isFinite(amount)) {
                    throw new Error("? requires numeric values.");
                }

                stack[current] = value - amount;
                pc += (match ? match[0].length : 0) + 1;
                continue;
            }

            if (c === "《") {
                const match = code.slice(pc).match(/^《(\d+)》/);

                if (!match) {
                    throw new Error("Invalid stack position.");
                }

                current = getPosition(Number(match[1]));
                pc += match[0].length;
                continue;
            }

            if (c === ";") {
                output += String(getValue());
                pc++;
                continue;
            }

            if (c === "#") {
                duplicate();
                pc++;
                continue;
            }

            if (c === "^") {
                pop();
                pc++;
                continue;
            }

            if (c === "°") {
                push(input);
                pc++;
                continue;
            }

            if (c === "(") {
                const parsed = parseValue(code, pc);
                push(parsed.value);
                pc = parsed.end;
                continue;
            }

            if (c === "§") {
                const match = code.slice(pc).match(/^§\s*(\d+(?:\.\d+)?)\s*§/);

                if (!match) {
                    throw new Error("Invalid delay; expected §seconds§.");
                }

                const milliseconds = Number(match[1]) * 1000;

                if (milliseconds > 60000) {
                    throw new Error("Delay cannot exceed 60 seconds.");
                }

                const until = Date.now() + milliseconds;

                while (Date.now() < until) {
                    /* synchronous delay */
                }

                pc += match[0].length;
                continue;
            }

            if (c === ":") {
                const { slash, separator } = findConditionalSeparators(code, pc);

                const expected = parseExpected(code.slice(pc + 1, slash));

                const branch = sameValue(getValue(), expected)
                    ? code.slice(slash + 1, separator)
                    : code.slice(separator + 1);

                execute(branch);
                return;
            }

            if (c === '"') {
                const marker = code.slice(pc).match(/^"(\d+)\s*=\s*(.*?)\s*=/);

                if (!marker) {
                    throw new Error("Invalid loop opening.");
                }

                const end = findLoopEnd(code, pc);
                const position = getPosition(Number(marker[1]));

                if (!sameValue(stack[position], parseExpected(marker[2]))) {
                    pc = end + 1;
                } else {
                    pc += marker[0].length;
                }

                continue;
            }

            if (c === "'") {
                const start = findLoopStart(code, pc);
                const opening = code.slice(start).match(/^"(\d+)\s*=\s*(.*?)\s*=/);

                if (!opening) {
                    throw new Error("Invalid loop opening.");
                }

                const expected = parseExpected(opening[2]);

                if (sameValue(getValue(), expected)) {
                    pc = start + opening[0].length;
                } else {
                    pc++;
                }

                continue;
            }

            if (c === "*" && code[pc + 1] === "<") {
                const end = findClosing(code, pc + 1, "<", ">");
                const repetitions = Math.floor(Number(getValue()));

                if (!Number.isFinite(repetitions) || repetitions < 0) {
                    throw new Error("Invalid repetition count.");
                }

                for (let i = 0; i < repetitions; i++) {
                    execute(code.slice(pc + 2, end));
                }

                pc = end + 1;
                continue;
            }

            if (["+", "-", "*", "/", "%"].includes(c)) {
                const match = code.slice(pc + 1).match(/^\s*(《\d+》|-?(?:\d+(?:\.\d*)?|\.\d+))/);

                if (!match) {
                    throw new Error("Expected a number or stack position after " + c + ".");
                }

                const token = match[1];

                const right = token.startsWith("《")
                    ? Number(stack[getPosition(token.slice(1, -1))])
                    : Number(token);

                const left = Number(getValue());

                if (!Number.isFinite(left) || !Number.isFinite(right)) {
                    throw new Error("Arithmetic requires numeric values.");
                }

                if (c === "+") stack[current] = left + right;
                if (c === "-") stack[current] = left - right;
                if (c === "*") stack[current] = left * right;
                if (c === "/") stack[current] = left / right;
                if (c === "%") stack[current] = left % right;

                pc += match[0].length + 1;
                continue;
            }

            throw new Error("Unknown command: " + c);
        }
    }

    execute(program);
    return output;
}
