const { io } = require("socket.io-client");

const SERVER_URL = "http://localhost:5001";

describe("DevBox Socket.IO Tests", () => {

    let socket;

    beforeAll((done) => {

        socket = io(SERVER_URL, {
            transports: ["websocket"],
        });

        socket.on("connect", () => {

            console.log("✅ Socket connected:", socket.id);

            done();

        });

        socket.on("connect_error", (error) => {

            done(error);

        });

    });


    afterAll(() => {

        if (socket) {
            socket.disconnect();
        }

    });


    test("Socket should connect successfully", () => {

        expect(socket.connected).toBe(true);

    });


    test("Should receive execution event", (done) => {

        socket.once("execution:completed", (data) => {

            console.log("📡 Execution event received:");
            console.log(data);

            expect(data).toBeDefined();

            done();

        });

        // Give the event system some time.
        setTimeout(() => {

            done(
                new Error(
                    "Did not receive execution:completed event within 10 seconds"
                )
            );

        }, 10000);

    }, 15000);

});