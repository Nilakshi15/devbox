const request = require("supertest");
const app = require("../src/app");

describe("DevBox Secure Execution Tests", () => {

    test("JavaScript should execute successfully", async () => {

        const response = await request(app)
            .post("/execute")
            .send({
                language: "javascript",
                code: "console.log(42)"
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.output).toBe("42");

    }, 15000);


    test("Python should execute successfully", async () => {

        const response = await request(app)
            .post("/execute")
            .send({
                language: "python",
                code: "print(42)"
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.output).toBe("42");

    }, 15000);


    test("C++ should execute successfully", async () => {

        const response = await request(app)
            .post("/execute")
            .send({
                language: "cpp",
                code: "#include <iostream>\\nusing namespace std;\\nint main(){ cout << 42; return 0; }"
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.output).toBe("42");

    }, 15000);


    test("Infinite loop should timeout", async () => {

        const response = await request(app)
            .post("/execute")
            .send({
                language: "javascript",
                code: "while(true) {}"
            });

        expect(response.body.success).toBe(false);
        expect(response.body.error)
            .toBe("Execution timed out after 10 seconds.");

    }, 20000);


    test("Memory limit should be enforced", async () => {

        const response = await request(app)
            .post("/execute")
            .send({
                language: "python",
                code: "x = bytearray(1024 * 1024 * 1024)"
            });

        expect(response.body.success).toBe(false);
        expect(response.body.error)
            .toContain("Memory limit exceeded");

    }, 20000);


    test("Runtime error should be captured", async () => {

        const response = await request(app)
            .post("/execute")
            .send({
                language: "javascript",
                code: "throw new Error('Test runtime error')"
            });

        expect(response.body.success).toBe(false);
        expect(response.body.stderr).toContain("Test runtime error");

    }, 15000);

});