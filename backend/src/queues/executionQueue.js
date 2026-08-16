const { Queue } = require("bullmq");

const redisConnection = require("../config/redis");


const executionQueue = new Queue("execution", {
    connection: redisConnection,

    defaultJobOptions: {
        attempts: 3,

        backoff: {
            type: "exponential",
            delay: 1000,
        },

        removeOnComplete: {
            count: 100,
        },

        removeOnFail: false,
    },
});


const deadLetterQueue = new Queue("execution-dead-letter", {
    connection: redisConnection,

    defaultJobOptions: {
        removeOnComplete: {
            count: 100,
        },

        removeOnFail: false,
    },
});


module.exports = {
    executionQueue,
    deadLetterQueue,
};