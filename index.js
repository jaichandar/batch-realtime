const express = require('express')
const app = express();
const morgan = require('morgan');
const dayjs = require('dayjs');
const requestQueue = require('./db/request_queue.json');
const fs = require('fs');
const { promisify } = require('util');
const { v4 } = require('uuid');

const readFileAsync = promisify(fs.readFile);
const writeFileAsync = promisify(fs.writeFile);

app.use(morgan('dev'));
app.use(express.json());

app.post('/batch', (req, res) => {
    try {
        const { userId, name, email, phone } = req.body;
        const path = `${process.cwd()}/db/request_queue.json`;
        const requestQueue = JSON.parse(fs.readFileSync(path, 'utf8'));

        if (Array.isArray(requestQueue)) {
            requestQueue.push({
                user_id: userId,
                name, 
                email, 
                phone,
                status: 'WAINTING_LIST',
                created_at:dayjs().$d,
                updated_at: dayjs().$d
            })
        }
        fs.writeFileSync(path, JSON.stringify(requestQueue, null, 2), 'utf8');
        return res.status(201).json({ success: true, message: 'Reservation in progress...' });
    } catch (error) {
        return res.status(400).json({ success: false, error });
    }
})

app.post('/real-time', async (req, res) => {
    try {
        const { name, email, phone } = req.body;

        const actionsPath = `${process.cwd()}/db/actions.json`;
        const completedPath = `${process.cwd()}/db/complete_reservation.json`;
        const failedPath = `${process.cwd()}/db/failed_reservation.json`;
        let actions = await readFileAsync(actionsPath, 'utf8')
        let completedItems = await readFileAsync(completedPath, 'utf8');
        let failedItems = await readFileAsync(failedPath, 'utf8');

        actions = JSON.parse(actions);
        completedItems = JSON.parse(completedItems);
        failedItems = JSON.parse(failedItems);

        console.log(actions, '<--- actions');
        console.log(completedItems, '<-- completedItems');
        console.log(failedItems, '<--- failedItems')

        let { total_seats, seats_reserved } = actions;
        let payalod;
        if (seats_reserved < total_seats) {
            payload = {
                user_id: v4(),
                name, email, phone, created_at: dayjs().$d, updated_at: dayjs().$d,
                status: 'RESERVED'
            }
            completedItems.push(payload);
            actions.seats_reserved++;
            console.log(seats_reserved ,"<--- 69");
            await writeFileAsync(completedPath, JSON.stringify(completedItems, null, 2), 'utf8');
            await writeFileAsync(actionsPath, JSON.stringify(actions, null, 2), 'utf8');
            return res.status(200).json({ success: true, message: 'Seat reserved' });
        } else {
            payload = {
                user_id: v4(),
                name, email, phone, created_at: dayjs().$d, updated_at: dayjs().$d,
                status: 'NOT_RESERVED'
            }
            failedItems.push(payload);
            await writeFileAsync(failedPath, JSON.stringify(failedItems, null, 2), 'utf8');
            return res.status(400).json({ success: false, message: 'Seats Filled, not able to book the reservation' })
        }
    } catch (error) {
        console.log(error, '<--- error')
        return res.status(500).json({ success: false, error });
    }
})

const PORT = 4000;
app.listen(PORT, () => {
    console.log(`Application Running on port: ${PORT}`);
})