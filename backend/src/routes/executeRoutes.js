const express = require("express");

const router = express.Router();

const {
    execute,
} = require("../controllers/executeController");

const executionQueue = require("../queues/executionQueue");


router.post("/", execute);


router.get("/:jobId", async (req, res) => {

    try {

        const {
            jobId,
        } = req.params;


        const job = await executionQueue.getJob(jobId);


        if (!job) {

            return res.status(404).json({

                success: false,

                error: "Job not found",

            });

        }


        const state = await job.getState();


        // -----------------------------------------
        // Job still running / waiting
        // -----------------------------------------

        if (
            state === "waiting" ||
            state === "active" ||
            state === "delayed"
        ) {

            return res.json({

                success: true,

                jobId: job.id,

                status: state,

            });

        }


        // -----------------------------------------
        // Completed
        // -----------------------------------------

        if (state === "completed") {

            return res.json({

                success: true,

                jobId: job.id,

                status: "completed",

                result: job.returnvalue,

            });

        }


        // -----------------------------------------
        // Failed
        // -----------------------------------------

        if (state === "failed") {

            return res.json({

                success: false,

                jobId: job.id,

                status: "failed",

                error: job.failedReason,

            });

        }


        return res.json({

            success: true,

            jobId: job.id,

            status: state,

        });


    } catch (error) {

        console.error(
            "Job status error:",
            error
        );


        return res.status(500).json({

            success: false,

            error: "Failed to fetch job status",

        });

    }

});


module.exports = router;