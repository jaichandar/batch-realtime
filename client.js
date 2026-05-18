const { faker } = require('@faker-js/faker');
const http = require('http');
const { v4 } = require('uuid');
const fs = require('fs');
const { promisify } = require('util');

const readFileAsync = promisify(fs.readFile);
const writeFileAsync = promisify(fs.writeFile);

const agent = new http.Agent({ keepAlive: false });

class Seeder {
    async createData() {
        try {
            const path = `${process.cwd()}/db/logs.json`;
            let logs = [];
            try {
                const raw = await readFileAsync(path, 'utf8');
                logs = JSON.parse(raw);
                console.log(`Found ${logs.length} existing log entries, appending to them...`);
            } catch {
                console.log('No existing logs.json found, starting fresh...');
            }

            const users = faker.helpers.multiple(this.createUser, { count: 200 });

            for (let i = 0; i < users.length; i++) {
                const res = await this.postWithRetry(users[i], i, 5);

                if (res) {
                    logs.push({ ...res, iteration: i });
                    await writeFileAsync(path, JSON.stringify(logs, null, 2), 'utf8');
                    console.log(`[${i + 1}/100] Saved. Total log entries: ${logs.length}`);
                }
                await new Promise((resolve) => setTimeout(resolve, 200));
            }

            console.log('Data seeded successfully...');
        } catch (error) {
            console.log('Fatal error:', error);
        }
    }

    async postWithRetry(user, iteration, retries) {
        for (let attempt = 1; attempt <= retries; attempt++) {
            try {
                const data = await fetch('http://localhost:4000/batch', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(user),
                    agent,
                });
                return await data.json();
            } catch (err) {
                console.warn(`Attempt ${attempt} failed for iteration ${iteration}: ${err.message}`);
                if (attempt === retries) {
                    console.error(`All ${retries} attempts failed for iteration ${iteration}`);
                    return null;
                }
                // Back-off grows with each attempt: 200ms, 400ms, 600ms...
                await new Promise((resolve) => setTimeout(resolve, 200 * attempt));
            }
        }
    }

    createUser() {
        return {
            userId: v4(),
            name: faker.internet.username(),
            email: faker.internet.email(),
            phone: faker.phone.number(),
        };
    }
}

const seeder = new Seeder();
seeder.createData();