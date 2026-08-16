const { executionQueue } = require("../queues/executionQueue");


const execute = async (req, res) => {

    try {

        const {
            language,
            code,
        } = req.body;


        // -----------------------------------------
        // Validate request
        // -----------------------------------------

        if (!language || !code) {

            return res.status(400).json({

                success: false,

                error: "language and code are required",

            });

        }


        // -----------------------------------------
        // Add execution job
        // -----------------------------------------

        const job = await executionQueue.add(
            "execute-code",
            {
                language,
                code,
            }
        );


        // -----------------------------------------
        // Return immediately
        // -----------------------------------------

        return res.status(202).json({

            success: true,

            jobId: job.id,

            status: "queued",

            message: "Code execution queued successfully",

        });


    } catch (error) {

        console.error(
            "Queue error:",
            error
        );


        return res.status(500).json({

            success: false,

            error: "Failed to queue execution",

        });

    }

};


module.exports = {
    execute,
};