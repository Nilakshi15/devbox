const executeService = require("../services/executeService");


const execute = async (req, res) => {

    try {

        const { language, code } = req.body;


        // Validate request
        if (!language || !code) {

            return res.status(400).json({
                success: false,
                error: "language and code are required",
            });

        }


        // Supported languages
        const supportedLanguages = [
            "javascript",
            "python",
            "cpp",
        ];


        if (!supportedLanguages.includes(language)) {

            return res.status(400).json({

                success: false,

                error: `Unsupported language. Supported languages: ${supportedLanguages.join(", ")}`,

            });

        }


        // Execute code
        const result = await executeService.executeCode(
            language,
            code
        );


        // Execution failed
        if (!result.success) {

            return res.status(400).json({

                success: false,

                error: result.error || "Execution failed",

                output: result.stdout,

                stderr: result.stderr,

                exitCode: result.exitCode,

            });

        }


        // Execution successful
        return res.json({

            success: true,

            output: result.stdout.trim(),

            stderr: result.stderr.trim(),

            exitCode: result.exitCode,

        });


    } catch (error) {

        console.error("Execution error:", error);


        return res.status(500).json({

            success: false,

            error: "Failed to execute code",

        });

    }

};


module.exports = {
    execute,
};