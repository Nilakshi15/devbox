const express = require("express");

const router = express.Router();

const executeController = require("../controllers/executeController");
const { executionQueue } = require("../queues/executionQueue");


// =====================================================
// POST /execute
// Submit code for asynchronous execution
// =====================================================

router.post("/", executeController.execute);


// =====================================================
// GET /execute/:jobId
// Check execution status and result
// =====================================================

router.get("/:jobId", async (req, res) => {

    try {

        const { jobId } = req.params;


        // -------------------------------------------------
        // Find job in BullMQ
        // -------------------------------------------------

        const job = await executionQueue.getJob(jobId);


        // -------------------------------------------------
        // Job not found
        // -------------------------------------------------

        if (!job) {

            return res.status(404).json({

                success: false,

                error: "Job not found",

            });

        }


        // -------------------------------------------------
        // Get current BullMQ state
        // -------------------------------------------------

        const state = await job.getState();


        // =================================================
        // COMPLETED
        // =================================================

        if (state === "completed") {

            const result = job.returnvalue;


            /*
             * IMPORTANT:
             *
             * BullMQ "completed" means the worker itself
             * successfully processed the job.
             *
             * It does NOT necessarily mean the user's
             * program executed successfully.
             *
             * Example:
             *
             * result.success === false
             * result.errorType === "runtime_error"
             *
             * In that case BullMQ is completed, but the
             * actual code execution failed.
             */


            if (result && result.success === false) {

                return res.json({

                    success: false,

                    jobId: job.id,

                    status: "failed",

                    result: result,

                    error:
                        result.error ||
                        "Program execution failed",

                });

            }


            // -------------------------------------------------
            // Program executed successfully
            // -------------------------------------------------

            return res.json({

                success: true,

                jobId: job.id,

                status: "completed",

                result: result,

            });

        }


        // =================================================
        // ACTUAL BULLMQ FAILURE
        // =================================================

        if (state === "failed") {

            return res.json({

                success: false,

                jobId: job.id,

                status: "failed",

                /*
                 * If BullMQ itself failed, there may be
                 * no execution result.
                 */
                result: null,

                error:
                    job.failedReason ||
                    "Worker failed to process job",

            });

        }


        // =================================================
        // WAITING
        // =================================================

        if (state === "waiting") {

            return res.json({

                success: true,

                jobId: job.id,

                status: "waiting",

            });

        }


        // =================================================
        // ACTIVE
        // =================================================

        if (state === "active") {

            return res.json({

                success: true,

                jobId: job.id,

                status: "active",

            });

        }


        // =================================================
        // DELAYED
        // =================================================

        if (state === "delayed") {

            return res.json({

                success: true,

                jobId: job.id,

                status: "delayed",

            });

        }


        // =================================================
        // UNKNOWN STATE
        // =================================================

        return res.json({

            success: true,

            jobId: job.id,

            status: state,

        });

    }


    // =====================================================
    // SERVER ERROR
    // =====================================================

    catch (error) {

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