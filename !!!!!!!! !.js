
/*
 * !!!!!!!! !
 * Interpreter for Interpret Esolangs Online
 *
 * Public Domain / CC0-1.0
 * Created by Yoshifan66 (all lowercase)
 */

function yoshifan66(program, input) {
    const stack = [0];
    let current = 0;
    let output = "";

    let inputPosition = 0;
    let steps = 0;

    const MAX_STEPS = 1000000;

    function getPosition(n) {
        const index = stack.length - Number(n);

        if (!Number.isInteger(Number(n)) ||
            n < 1 ||
            index < 0 ||
            index >= stack.length) {
            throw new Error("Invalid stack position: " + n);
        }

        return index;
    }

    function getValue() {
        return stack[current];
    }

    function setValue(value) {
        stack[current] = value;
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

        if (current > 0) {
            current--;
        } else {
            current = 0;
        }
    }

    function duplicate() {
        stack.splice(current + 1, 0, getValue());
    }

    function findClosing(code, start, open, close) {
        let depth = 1;

        for (let i = start + 1; i < code.length; i++) {
            if (code[i] === open) depth++;
            if (code[i] === close) depth--;

            if (depth === 0) return i;
        }

        throw new Error("Unmatched " + open);
    }

    function findLoopEnd(code, start) {
        let depth = 0;

        for (let i = start + 1; i < code.length; i++) {
            if (code[i] === '"') depth++;
            if (code[i] === "'") {
                if (depth === 0) {
                    throw new Error("Unmatched '");
                }

                depth--;

                if (depth === 0) return i;
            }
        }

        throw new Error("Unmatched \"");
    }

    function evaluateExpression(expression) {
        expression = expression.trim();

        const tokens = expression.match(
            /《\d+》|(?:\d+(?:\.\d*)?|\.\d+)|[()+\-*/%^]/g
        );

        if (!tokens || tokens.join("") !== expression.replace(/\s/g, "")) {
            return null;
        }

        let position = 0;

        function peek() {
            return tokens[position];
        }

        function consume() {
            return tokens[position++];
        }

        function primary() {
            const token = consume();

            if (token === "+") return primary();
            if (token === "-") return -primary();

            if (token === "(") {
                const value = addSub();

                if (consume() !== ")") {
                    throw new Error("Missing ) in expression.");
                }

                return value;
            }

            if (token && token.startsWith("《")) {
                const n = Number(token.slice(1, -1));
                return Number(stack[getPosition(n)]);
            }

            const value = Number(token);

            if (!Number.isFinite(value)) {
                throw new Error("Invalid number.");
            }

            return value;
        }

        function power() {
            let value = primary();

            if (peek() === "^") {
                consume();
                value = Math.pow(value, power());
            }

            return value;
        }

        function multiply() {
            let value = power();

            while (["*", "/", "%"].includes(peek())) {
                const operator = consume();
                const right = power();

                if (operator === "*") value *= right;
                if (operator === "/") value /= right;
                if (operator === "%") value %= right;
            }

            return value;
        }

        function addSub() {
            let value = multiply();

            while (peek() === "+" || peek() === "-") {
                const operator = consume();
                const right = multiply();

                if (operator === "+") value += right;
                if (operator === "-") value -= right;
            }

            return value;
        }

        const result = addSub();

        if (position !== tokens.length) {
            throw new Error("Invalid expression: " + expression);
        }

        return result;
    }

    function parseValue(code, start) {
        const end = findClosing(code, start, "(", ")");
        const content = code.slice(start + 1, end);

        const expression = evaluateExpression(content);

        return {
            value: expression === null ? content : expression,
            end: end + 1
        };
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

            // Increment
            if (c === "!") {
                const match = code.slice(pc + 1).match(/^\s*(-?\d+(?:\.\d+)?)/);

                if (!match) {
                    throw new Error("Expected a number after !");
                }

                setValue(Number(getValue()) + Number(match[1]));
                pc += match[0].length + 1;
                continue;
            }

            // Decrement
            if (c === "?") {
                const match = code.slice(pc + 1).match(/^\s*(-?\d+(?:\.\d+)?)/);

                if (!match) {
                    throw new Error("Expected a number after ?");
                }

                setValue(Number(getValue()) - Number(match[1]));
                pc += match[0].length + 1;
                continue;
            }

            // Change current stack position
            if (c === "《") {
                const match = code.slice(pc).match(/^《(\d+)》/);

                if (!match) {
                    throw new Error("Invalid stack position.");
                }

                current = getPosition(Number(match[1]));
                pc += match[0].length;
                continue;
            }

            // Print
            if (c === ";") {
                output += String(getValue());
                pc++;
                continue;
            }

            // Duplicate
            if (c === "#") {
                duplicate();
                pc++;
                continue;
            }

            // Pop
            if (c === "^") {
                pop();
                pc++;
                continue;
            }

            // Input
            if (c === "°") {
                if (inputPosition < input.length) {
                    push(input.slice(inputPosition));
                    inputPosition = input.length;
                } else {
                    push("");
                }

                pc++;
                continue;
            }

            // Push a value
            if (c === "(") {
                const parsed = parseValue(code, pc);
                push(parsed.value);
                pc = parsed.end;
                continue;
            }

            // Conditional: :value/true.false
            if (c === ":") {
                const slash = code.indexOf("/", pc + 1);

                if (slash === -1) {
                    throw new Error("Missing / in conditional.");
                }

                const condition = code.slice(pc + 1, slash).trim();
                const expected = evaluateExpression(condition);

                const separator = code.indexOf(".", slash + 1);

                if (separator === -1) {
                    throw new Error("Missing . in conditional.");
                }

                const trueCode = code.slice(slash + 1, separator);
                const falseCode = code.slice(separator + 1);

                if (Number(getValue()) === Number(expected)) {
                    execute(trueCode);
                } else {
                    execute(falseCode);
                }

                return;
            }

            // Loop start
            if (c === '"') {
                const marker = code.slice(pc).match(/^"(\d+)\s*=\s*(.*?)\s*=/);

                if (!marker) {
                    throw new Error("Invalid loop opening.");
                }

                const stackPosition = Number(marker[1]);
                const expected = marker[2].trim();

                const end = findLoopEnd(code, pc);

                if (String(stack[getPosition(stackPosition)]) !== expected) {
                    pc = end + 1;
                } else {
                    pc += marker[0].length;
                }

                continue;
            }

            // Loop end
            if (c === "'") {
                const marker = code.slice(pc).match(/^'\s*/);

                const start = findLoopStart(code, pc);

                const opening = code.slice(start).match(/^"(\d+)\s*=\s*(.*?)\s*=/);

                const stackPosition = Number(opening[1]);
                const expected = opening[2].trim();

                if (String(getValue()) === expected) {
                    pc = start + opening[0].length;
                } else {
                    pc++;
                }

                continue;
            }

            // Repetition: *<code>
            if (c === "*") {
                if (code[pc + 1] !== "<") {
                    throw new Error("Expected < after *.");
                }

                const end = findClosing(code, pc + 1, "<", ">");
                const body = code.slice(pc + 2, end);
                const repetitions = Math.floor(Number(getValue()));

                if (!Number.isFinite(repetitions) || repetitions < 0) {
                    throw new Error("Invalid repetition count.");
                }

                for (let i = 0; i < repetitions; i++) {
                    execute(body);
                }

                pc = end + 1;
                continue;
            }

            pc++;
        }
    }

    function findLoopStart(code, end) {
        let depth = 0;

        for (let i = end - 1; i >= 0; i--) {
            if (code[i] === "'") depth++;
            if (code[i] === '"') {
                if (depth === 0) return i;
                depth--;
            }
        }

        throw new Error("Unmatched loop ending.");
    }

    execute(program);

    return output;
}
