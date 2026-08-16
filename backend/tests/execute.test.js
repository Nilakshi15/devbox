const request = require("supertest");
const app = require("../src/app");


// Poll the job until it completes
async function waitForJob(jobId, timeout = 30000) {
    const start = Date.now();

    while (Date.now() - start < timeout) {

        const response = await request(app)
            .get(`/execute/${jobId}`);

        if (response.statusCode !== 200) {
            throw new Error(
                `Failed to fetch job ${jobId}: ${JSON.stringify(response.body)}`
            );
        }

        const body = response.body;

        if (
            body.status === "completed" ||
            body.status === "failed"
        ) {
            return body;
        }

        // Wait 500ms before polling again
        await new Promise(resolve => setTimeout(resolve, 500));
    }

    throw new Error(`Job ${jobId} did not complete within ${timeout}ms`);
}


async function submitCode(language, code) {

    const response = await request(app)
        .post("/execute")
        .send({
            language,
            code,
        });

    expect(response.statusCode).toBe(202);
    expect(response.body.success).toBe(true);
    expect(response.body.jobId).toBeDefined();

    return response.body.jobId;
}


describe("DevBox Async Secure Execution Tests", () => {

    test("JavaScript should execute successfully", async () => {

        const jobId = await submitCode(
            "javascript",
            "console.log(42)"
        );

        const result = await waitForJob(jobId);

        expect(result.status).toBe("completed");
        expect(result.result.success).toBe(true);
        expect(result.result.stdout.trim()).toBe("42");
        expect(result.result.exitCode).toBe(0);

    }, 30000);


    test("Python should execute successfully", async () => {

        const jobId = await submitCode(
            "python",
            "print(42)"
        );

        const result = await waitForJob(jobId);

        expect(result.status).toBe("completed");
        expect(result.result.success).toBe(true);
        expect(result.result.stdout.trim()).toBe("42");
        expect(result.result.exitCode).toBe(0);

    }, 30000);


    test("C++ should execute successfully", async () => {

        const jobId = await submitCode(
            "cpp",
            `
#include <iostream>
using namespace std;

int main() {
    cout << 42;
    return 0;
}
`
        );

        const result = await waitForJob(jobId);

        expect(result.status).toBe("completed");
        expect(result.result.success).toBe(true);
        expect(result.result.stdout.trim()).toBe("42");
        expect(result.result.exitCode).toBe(0);

    }, 30000);


    test("Infinite loop should timeout", async () => {

        const jobId = await submitCode(
            "javascript",
            "while(true) {}"
        );

        const result = await waitForJob(jobId, 30000);

        expect(result.status).toBe("failed");
        expect(result.result.success).toBe(false);

        expect(result.result.error)
            .toBe("Execution timed out after 10 seconds.");

        expect(result.result.exitCode).toBe(137);

    }, 60000);


   test("Memory limit should be enforced", async () => {

    const jobId = await submitCode(
        "javascript",
        `
        const chunks = [];

        while (true) {
            const chunk = Buffer.alloc(10 * 1024 * 1024, 1);
            chunks.push(chunk);
        }
`
        );

        const result = await waitForJob(jobId, 30000);

        expect(result.status).toBe("failed");
        expect(result.result.success).toBe(false);

        expect(result.result.error)
        .toContain("Memory limit exceeded");

    }, 30000);


    test("Runtime error should be captured", async () => {

        const jobId = await submitCode(
            "javascript",
            "throw new Error('Test runtime error')"
        );

        const result = await waitForJob(jobId);

        expect(result.status).toBe("failed");
        expect(result.result.success).toBe(false);

        expect(result.result.stderr)
            .toContain("Test runtime error");

    }, 30000);

});