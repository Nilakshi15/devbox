const Docker = require("dockerode");

const docker = new Docker();

const EXECUTION_TIMEOUT = 10_000; // 10 seconds
const MEMORY_LIMIT = 256 * 1024 * 1024; // 256 MB


// ==========================================
// LANGUAGE CONFIGURATION
// ==========================================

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


// ==========================================
// EXECUTE CODE
// ==========================================

async function executeCode(language, code) {

    const config = LANGUAGE_CONFIG[language];


    // Check language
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

        // ==================================
        // CREATE CONTAINER
        // ==================================

        container = await docker.createContainer({

            Image: config.image,

            Cmd: config.command(code),

            AttachStdout: true,
            AttachStderr: true,

            Tty: false,


            // ==================================
            // ENVIRONMENT
            // ==================================

            Env: [
                "TMPDIR=/tmp",
            ],


            // ==================================
            // WORKING DIRECTORY
            // ==================================

            WorkingDir: "/workspace",


            // ==================================
            // CONTAINER SECURITY
            // ==================================

            HostConfig: {

                // ------------------------------
                // Memory limit
                // ------------------------------

                Memory: MEMORY_LIMIT,


                // ------------------------------
                // CPU limit
                // ------------------------------

                CpuShares: 1024,


                // ------------------------------
                // Disable internet
                // ------------------------------

                NetworkMode: "none",


                // ------------------------------
                // Read-only root filesystem
                // ------------------------------

                ReadonlyRootfs: true,


                // ------------------------------
                // Writable temporary filesystems
                // ------------------------------

                Tmpfs: {

                    // GCC temporary files
                    "/tmp": "rw,exec,nosuid,size=64m",

                    // Source code + compiled executable
                    "/workspace": "rw,exec,nosuid,size=64m",

                },


                // ------------------------------
                // Prevent privilege escalation
                // ------------------------------

                SecurityOpt: [
                    "no-new-privileges:true",
                ],


                // ------------------------------
                // Manual cleanup
                // ------------------------------

                AutoRemove: false,

            },

        });


        // ==================================
        // ATTACH OUTPUT
        // ==================================

        const stream = await container.attach({

            stream: true,

            stdout: true,

            stderr: true,

        });


        // ==================================
        // START CONTAINER
        // ==================================

        await container.start();


        // ==================================
        // WAIT FOR EXECUTION
        // ==================================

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


        // ==================================
        // TIMEOUT
        // ==================================

        timeoutHandle = setTimeout(async () => {

            timedOut = true;


            try {

                await container.kill();

            } catch (error) {

                // Container may already be stopped

            }

        }, EXECUTION_TIMEOUT);


        // Wait for result
        const result = await resultPromise;


        clearTimeout(timeoutHandle);


        // ==================================
        // TIMEOUT RESPONSE
        // ==================================

        if (timedOut) {

            return {

                success: false,

                error: "Execution timed out after 10 seconds.",

                stdout: result.stdout,

                stderr: result.stderr,

                exitCode: 137,

            };

        }


        // ==================================
        // NORMAL RESPONSE
        // ==================================

        return {

            success: result.exitCode === 0,

            stdout: result.stdout,

            stderr: result.stderr,

            exitCode: result.exitCode,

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

        // ==================================
        // CLEANUP CONTAINER
        // ==================================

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


// ==========================================
// EXPORT
// ==========================================

module.exports = {
    executeCode,
};