const executeService = require("../services/executeService");


const execute = async (req, res) => {

    try {

        const { language, code } = req.body;


        // ---------------------------------------------
        // Validate request
        // ---------------------------------------------

        if (!language || !code) {

            return res.status(400).json({

                success: false,

                error: "language and code are required",

            });

        }


        // ---------------------------------------------
        // Execute through language router
        // ---------------------------------------------

        const result = await executeService.executeCode(
            language,
            code
        );


        // ---------------------------------------------
        // Execution failed
        // ---------------------------------------------

        if (!result.success) {

            return res.status(400).json({

                success: false,

                errorType: result.errorType,

                error: result.error,

                output: result.stdout,

                stderr: result.stderr,

                exitCode: result.exitCode,

            });

        }


        // ---------------------------------------------
        // Success
        // ---------------------------------------------

        return res.status(200).json({

            success: true,

            output: result.stdout.trim(),

            stderr: result.stderr.trim(),

            exitCode: result.exitCode,

        });


    } catch (error) {

        console.error("Execution error:", error);


        return res.status(500).json({

            success: false,

            errorType: "server_error",

            error: "Failed to execute code",

        });

    }

};


module.exports = {
    execute,
};