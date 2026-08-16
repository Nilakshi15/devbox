const Docker = require("dockerode");

const docker = new Docker();

const EXECUTION_TIMEOUT = 10_000;
const MEMORY_LIMIT = 256 * 1024 * 1024; // 256 MB
const CPU_LIMIT = 1_000_000_000; // 1 CPU


const LANGUAGE_CONFIG = {

    javascript: {
        image: "node:22-alpine",

        command: (code) => [
            "node",
            "-e",
            code,
        ],
    },


    python: {
        image: "python:3.12-alpine",

        command: (code) => [
            "python",
            "-c",
            code,
        ],
    },


    cpp: {
        image: "gcc:14",

        command: (code) => [
            "sh",
            "-c",
            `printf '%b' ${JSON.stringify(code)} > /workspace/main.cpp && g++ /workspace/main.cpp -o /workspace/main && /workspace/main`,
        ],
    },

};


async function executeCode(language, code) {

    const config = LANGUAGE_CONFIG[language];

    if (!config) {

        return {
            success: false,
            error: `Unsupported language: ${language}`,
            stdout: "",
            stderr: "",
            exitCode: null,
        };

    }


    let container = null;
    let timeoutHandle = null;
    let timedOut = false;


    try {

        container = await docker.createContainer({
            Image: config.image,
            Cmd: config.command(code),

            AttachStdout: true,
            AttachStderr: true,

            Tty: false,
            Env: [
                "TMPDIR=/tmp",
            ],

            WorkingDir: "/workspace",

            HostConfig: {

                // 256 MB memory limit
                Memory: MEMORY_LIMIT,

                // 1 CPU limit
                NanoCpus: CPU_LIMIT,

                // No internet access
                NetworkMode: "none",

                // Read-only root filesystem
                ReadonlyRootfs: true,

                // Writable temporary areas
                Tmpfs: {
                    "/tmp": "rw,exec,nosuid,size=64m",
                    "/workspace": "rw,exec,nosuid,size=64m",
                },

                // Prevent privilege escalation
                SecurityOpt: [
                    "no-new-privileges:true",
                ],

                AutoRemove: false,

            },

        });


        const stream = await container.attach({
            stream: true,
            stdout: true,
            stderr: true,
        });


        await container.start();


        const resultPromise = new Promise((resolve, reject) => {

            let stdout = "";
            let stderr = "";

            docker.modem.demuxStream(
                stream,

                {
                    write: (data) => {
                        stdout += data.toString();
                    },
                },

                {
                    write: (data) => {
                        stderr += data.toString();
                    },
                }

            );


            container.wait((error, result) => {

                if (error) {
                    reject(error);
                    return;
                }

                resolve({
                    stdout,
                    stderr,
                    exitCode: result.StatusCode,
                });

            });

        });


        // 10 second timeout
        timeoutHandle = setTimeout(async () => {

            timedOut = true;
            try {
                await container.kill();
            } 
            
            catch (error) {
                // Container may already be stopped
            }

        }, EXECUTION_TIMEOUT);


        const result = await resultPromise;

        clearTimeout(timeoutHandle);

        // TIMEOUT
        if (timedOut) {

            return {
                success: false,
                error: "Execution timed out after 10 seconds.",
                stdout: result.stdout,
                stderr: result.stderr,
                exitCode: 137,
            };

        }

        // MEMORY LIMIT
        if (result.exitCode === 137) {

            return {
                success: false,
                error: "Memory limit exceeded. Maximum allowed memory is 256 MB.",
                stdout: result.stdout,
                stderr: result.stderr,
                exitCode: 137,
            };

        }

        // RUNTIME / COMPILATION ERROR
        if (result.exitCode !== 0) {

            return {
                success: false,
                error: "Execution failed",
                stdout: result.stdout,
                stderr: result.stderr,
                exitCode: result.exitCode,
            };

        }

        // SUCCESS
        return {
            success: true,
            stdout: result.stdout,
            stderr: result.stderr,
            exitCode: 0,
        };


    } catch (error) {
        if (timeoutHandle) {
            clearTimeout(timeoutHandle);
        }

        return {
            success: false,
            error: error.message,
            stdout: "",
            stderr: "",
            exitCode: null,
        };

    } finally {
        if (container) {
            try {
                await container.remove({
                    force: true,
                });

            } catch (error) {
                // Ignore cleanup errors
            }

        }

    }

}


module.exports = {
    executeCode,
};