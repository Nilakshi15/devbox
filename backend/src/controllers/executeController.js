const executeService = require("../services/executeService");

const execute = async (req, res) => {
    try {
        const { language, code } = req.body;

        if (!language || !code) {
            return res.status(400).json({
                error: "language and code are required",
            });
        }

        if (language !== "javascript") {
            return res.status(400).json({
                error: "Currently only JavaScript is supported",
            });
        }

        const result = await executeService.executeJavaScript(code);

        if (result.exitCode !== 0) {
            return res.status(400).json({
                error: result.stderr || "Execution failed",
                output: result.stdout,
                exitCode: result.exitCode,
            });
        }

        return res.json({
            output: result.stdout.trim(),
        });

    } catch (error) {
        console.error("Execution error:", error);

        return res.status(500).json({
            error: "Failed to execute code",
        });
    }
};

module.exports = {
    execute,
};