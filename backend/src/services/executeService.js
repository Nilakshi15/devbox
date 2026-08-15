const Docker = require("dockerode");

const docker = new Docker();

async function executeJavaScript(code) {
    let container;

    try {
        container = await docker.createContainer({
            Image: "node:22-alpine",
            Cmd: ["node", "-e", code],
            AttachStdout: true,
            AttachStderr: true,
            Tty: false,
        });

        const stream = await container.attach({
            stream: true,
            stdout: true,
            stderr: true,
        });

        await container.start();

        const output = await new Promise((resolve, reject) => {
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

            container.wait((err, result) => {
                if (err) {
                    reject(err);
                    return;
                }

                resolve({
                    stdout,
                    stderr,
                    exitCode: result.StatusCode,
                });
            });
        });

        return output;

    } finally {
        if (container) {
            try {
                await container.remove({ force: true });
            } catch (error) {
                // Container may already be removed
            }
        }
    }
}

module.exports = {
    executeJavaScript,
};