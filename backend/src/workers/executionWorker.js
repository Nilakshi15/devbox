const { Worker } = require("bullmq");

const redisConnection = require("../config/redis");

const executeService = require("../services/executeService");


const executionWorker = new Worker(
    "execution",

    async (job) => {

        const {
            language,
            code,
        } = job.data;


        console.log(
            `⚙️ Executing job ${job.id} (${language})`
        );


        const result = await executeService.executeCode(
            language,
            code
        );


        console.log(
            `✅ Job ${job.id} completed`
        );


        return result;
    },

    {
        connection: redisConnection,

        concurrency: 2,
    }
);


executionWorker.on("completed", (job) => {

    console.log(
        `🎉 Job ${job.id} completed successfully`
    );

});


executionWorker.on("failed", (job, error) => {

    console.error(
        `❌ Job ${job?.id} failed:`,
        error.message
    );

});


executionWorker.on("error", (error) => {

    console.error(
        "❌ Worker error:",
        error.message
    );

});


module.exports = executionWorker;