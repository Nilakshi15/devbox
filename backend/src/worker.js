require("dotenv").config();

const {
    Worker,
} = require("bullmq");


const redisConnection =
    require("./config/redis");


const executeService =
    require("./services/executeService");


const {
    deadLetterQueue,
} = require("./queues/executionQueue");


// =====================================================
// EXECUTION WORKER
// =====================================================

const executionWorker = new Worker(

    "execution",

    async (job) => {

        const {
            language,
            code,
        } = job.data;


        console.log(
            `⚙️ Executing job ${job.id} (${language}) - attempt ${job.attemptsMade + 1}`
        );


        try {

            // =================================================
            // EXECUTE CODE
            // =================================================

            const result =
                await executeService.executeCode(
                    language,
                    code
                );


            // =================================================
            // LOG RESULT
            // =================================================

            console.log(
                `📦 Job ${job.id} execution result:`,
                result
            );


            /*
             * IMPORTANT
             *
             * Program-level failures are returned as a
             * normal execution result.
             *
             * Examples:
             *
             * - timeout
             * - memory limit
             * - runtime error
             * - compilation error
             *
             * These are NOT BullMQ infrastructure failures.
             *
             * Therefore we return the result instead of
             * throwing an exception.
             */

            return result;

        } catch (error) {

            console.error(
                `❌ Execution service error for job ${job.id}:`,
                error.message
            );


            /*
             * This is an actual worker/system failure.
             *
             * Throwing here allows BullMQ retry logic
             * to work correctly.
             */

            throw error;
        }

    },


    {
        connection: redisConnection,

        concurrency: 2,

        /*
         * Worker-level lock duration.
         *
         * This prevents long-running Docker executions
         * from being incorrectly considered stalled.
         */

        lockDuration: 60_000,

    }

);


// =====================================================
// WORKER READY
// =====================================================

executionWorker.on(
    "ready",
    () => {

        console.log(
            "🚀 DevBox execution worker started"
        );

    }
);


// =====================================================
// JOB ACTIVE
// =====================================================

executionWorker.on(
    "active",
    (job) => {

        console.log(
            `🔄 Job ${job.id} is now active`
        );

    }
);


// =====================================================
// JOB COMPLETED
// =====================================================

executionWorker.on(
    "completed",
    (job) => {

        console.log(
            `🎉 Job ${job.id} completed`
        );

    }
);


// =====================================================
// JOB FAILED
// =====================================================

executionWorker.on(
    "failed",
    async (job, error) => {

        if (!job) {
            return;
        }


        console.error(
            `❌ Job ${job.id} failed on attempt ${job.attemptsMade}:`,
            error.message
        );


        /*
         * Move permanently failed infrastructure jobs
         * to the Dead Letter Queue.
         */

        if (job.attemptsMade >= 3) {

            try {

                await deadLetterQueue.add(
                    "failed-execution",
                    {
                        originalJobId:
                            job.id,

                        language:
                            job.data.language,

                        code:
                            job.data.code,

                        error:
                            error.message,

                        failedAt:
                            new Date().toISOString(),
                    }
                );


                console.log(
                    `☠️ Job ${job.id} moved to Dead Letter Queue`
                );

            } catch (dlqError) {

                console.error(
                    "❌ Failed to add job to Dead Letter Queue:",
                    dlqError.message
                );

            }

        }

    }
);


// =====================================================
// WORKER ERROR
// =====================================================

executionWorker.on(
    "error",
    (error) => {

        console.error(
            "❌ Worker error:",
            error.message
        );

    }
);


// =====================================================
// GRACEFUL SHUTDOWN
// =====================================================

async function shutdown(signal) {

    console.log(
        `\n🛑 ${signal} received. Shutting down worker...`
    );


    try {

        await executionWorker.close();


        console.log(
            "✅ Worker shut down successfully"
        );


        process.exit(0);

    } catch (error) {

        console.error(
            "❌ Worker shutdown error:",
            error.message
        );


        process.exit(1);

    }

}


process.on(
    "SIGINT",
    () => shutdown("SIGINT")
);


process.on(
    "SIGTERM",
    () => shutdown("SIGTERM")
);


// =====================================================
// EXPORT
// =====================================================

module.exports = executionWorker;