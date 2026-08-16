const Docker = require("dockerode");

const docker = new Docker();

const EXECUTION_TIMEOUT = 10_000; // 10 seconds
const MEMORY_LIMIT = 256 * 1024 * 1024; // 256 MB
const CPU_LIMIT = 1_000_000_000; // 1 CPU


// =====================================================
// LANGUAGE CONFIGURATION
// =====================================================

const LANGUAGE_CONFIG = {

    javascript: {
        image: "node:22-alpine",

        prepareCommand: (code) => [
            "node",
            "-e",
            code,
        ],
    },

    python: {
        image: "python:3.12-alpine",

        prepareCommand: (code) => [
            "python",
            "-c",
            code,
        ],
    },

    cpp: {
        image: "gcc:14",

        prepareCommand: (code) => [
            "sh",
            "-c",
            `printf '%b' ${JSON.stringify(code)} > /workspace/main.cpp && \
g++ /workspace/main.cpp -o /workspace/main && \
/workspace/main`,
        ],
    },

};


// =====================================================
// EXECUTE CODE
// =====================================================

async function executeCode(language, code) {

    const config = LANGUAGE_CONFIG[language];

    if (!config) {

        return {
            success: false,
            errorType: "unsupported_language",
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

        // =================================================
        // CREATE CONTAINER
        // =================================================

        container = await docker.createContainer({

            Image: config.image,

            Cmd: config.prepareCommand(code),

            AttachStdout: true,
            AttachStderr: true,

            Tty: false,

            Env: [
                "TMPDIR=/tmp",
            ],

            WorkingDir: "/workspace",


            // =================================================
            // SECURITY
            // =================================================

            HostConfig: {

                // Maximum RAM
                Memory: MEMORY_LIMIT,

                // Prevent container from using swap
                MemorySwap: MEMORY_LIMIT,

                MemorySwappiness: 0,

                // 1 CPU
                NanoCpus: CPU_LIMIT,

                // No internet
                NetworkMode: "none",

                // Read-only root filesystem
                ReadonlyRootfs: true,

                // Temporary writable directories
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


        // =================================================
        // ATTACH STREAM
        // =================================================

        const stream = await container.attach({

            stream: true,

            stdout: true,

            stderr: true,

        });


        // =================================================
        // START
        // =================================================

        await container.start();


        // =================================================
        // EXECUTION PROMISE
        // =================================================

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


        // =================================================
        // TIMEOUT
        // =================================================

        timeoutHandle = setTimeout(async () => {

            timedOut = true;

            try {

                await container.kill();

            } catch (error) {

                // Container may already be stopped

            }

        }, EXECUTION_TIMEOUT);


        const result = await resultPromise;


        clearTimeout(timeoutHandle);
        timeoutHandle = null;


        // =================================================
        // INSPECT CONTAINER
        // =================================================

        let containerInfo = null;

        try {

            containerInfo = await container.inspect();

        } catch (error) {

            // Container may already be removed/stopped

        }


        const oomKilled =
            containerInfo &&
            containerInfo.State &&
            containerInfo.State.OOMKilled === true;


        // =================================================
        // TIMEOUT
        // =================================================

        if (timedOut) {

            return {

                success: false,

                errorType: "timeout",

                error: "Execution timed out after 10 seconds.",

                stdout: result.stdout,

                stderr: result.stderr,

                exitCode: 137,

            };

        }


        // =================================================
        // MEMORY LIMIT
        // =================================================

        if (
            oomKilled ||
            result.exitCode === 137
        ) {

            return {

                success: false,

                errorType: "memory_limit",

                error:
                    "Memory limit exceeded. Maximum allowed memory is 256 MB.",

                stdout: result.stdout,

                stderr: result.stderr,

                exitCode: 137,

            };

        }


        // =================================================
        // C++ COMPILATION ERROR
        // =================================================

        if (
            language === "cpp" &&
            result.exitCode !== 0
        ) {

            const isCompilationError =
                result.stderr.includes("error:") ||
                result.stderr.includes("fatal error") ||
                result.stderr.includes("undefined reference");


            if (isCompilationError) {

                return {

                    success: false,

                    errorType: "compile_error",

                    error: "C++ compilation failed.",

                    stdout: result.stdout,

                    stderr: result.stderr,

                    exitCode: result.exitCode,

                };

            }

        }


        // =================================================
        // RUNTIME ERROR
        // =================================================

        if (result.exitCode !== 0) {

            return {

                success: false,

                errorType: "runtime_error",

                error: "Program terminated with an error.",

                stdout: result.stdout,

                stderr: result.stderr,

                exitCode: result.exitCode,

            };

        }


        // =================================================
        // SUCCESS
        // =================================================

        return {

            success: true,

            errorType: null,

            error: null,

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

            errorType: "system_error",

            error: error.message,

            stdout: "",

            stderr: "",

            exitCode: null,

        };

    } finally {

        // =================================================
        // CLEANUP
        // =================================================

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