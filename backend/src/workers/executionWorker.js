const { Worker } = require("bullmq");

const redisConnection = require("../config/redis");
const executeService = require("../services/executeService");

const {
    deadLetterQueue,
} = require("../queues/executionQueue");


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

            const result = await executeService.executeCode(
                language,
                code
            );

            console.log(
                `📦 Job ${job.id} execution result:`,
                result
            );

            /*
             * VERY IMPORTANT
             *
             * Runtime errors, compile errors,
             * memory limits and timeouts are
             * NORMAL execution results.
             *
             * DO NOT throw here.
             */

            return result;

        } catch (error) {

            /*
             * This catch is ONLY for genuine
             * worker/system errors.
             */

            console.error(
                `❌ System error in job ${job.id}:`,
                error
            );

            throw error;
        }
    },

    {
        connection: redisConnection,

        concurrency: 2,
    }
);


// =====================================================
// COMPLETED
// =====================================================

executionWorker.on("completed", (job, result) => {

    console.log(
        `🎉 Job ${job.id} completed`
    );

    console.log(
        `📦 Result:`,
        result
    );
});


// =====================================================
// FAILED
// =====================================================

executionWorker.on("failed", async (job, error) => {

    if (!job) {
        return;
    }

    console.error(
        `❌ BullMQ job ${job.id} failed:`,
        error.message
    );

    /*
     * Only actual worker/system failures
     * reach this event.
     *
     * User code errors should NOT come here.
     */

    if (job.attemptsMade >= 3) {

        try {

            await deadLetterQueue.add(
                "failed-execution",
                {
                    originalJobId: job.id,

                    language: job.data.language,

                    code: job.data.code,

                    error: error.message,

                    failedAt: new Date().toISOString(),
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
});


// =====================================================
// WORKER ERROR
// =====================================================

executionWorker.on("error", (error) => {

    console.error(
        "❌ Worker error:",
        error.message
    );

});


module.exports = executionWorker;