const Cron = require('node-cron');
const fs = require('fs');
const { promisify } = require('util');

const readFileAsync = promisify(fs.readFile);
const writeFileAsync = promisify(fs.writeFile);

const waitingListJob = Cron.schedule('* * * * *', async () => {   
    const pendingReservationPath = `${process.cwd()}/db/pending_reservation.json`;
    const waitingListPath = `${process.cwd()}/db/request_queue.json`;
    const [waitingRaw, pendingRaw] = await Promise.all([
        readFileAsync(waitingListPath, 'utf8'),
        readFileAsync(pendingReservationPath, 'utf8')
    ])

    const waitingList = JSON.parse(waitingRaw);
    let pendingList = JSON.parse(pendingRaw);

    if (Array.isArray(waitingList) && !waitingList.length) return;

    try {
        if (!Array.isArray(waitingList)) return;
        const updated = waitingList.map((val) => {
            val.status = 'PENDING_RESERVATION';
            val.priority = Math.round(Math.random() * 2);
            return val;
        });
        const pendingRes = await writeFileAsync(pendingReservationPath, JSON.stringify(updated, null, 2), 'utf8');
        const waitingRes = await writeFileAsync(waitingListPath, JSON.stringify([], null, 2), 'utf8');  
        console.log('writing job completed....');
    } catch (err) {
        console.log(err);
    }
})

console.log('Job started....');
waitingListJob.start();

const bookReservation = Cron.schedule('5 * * * *', async () => {
    try {
        const pendingPath = `${process.cwd()}/db/pending_reservation.json`;
        const actionPath = `${process.cwd()}/db/actions.json`;
        const completedPath = `${process.cwd()}/db/complete_reservation.json`;
        const failedPath = `${process.cwd()}/db/failed_reservation.json`

        const [
            rawPending, 
            rawActions, 
            rawCompleted, 
            rawFailed
        ] = await Promise.all([
            readFileAsync(pendingPath, 'utf8'),
            readFileAsync(actionPath, 'utf8'),
            readFileAsync(completedPath, 'utf8'),
            readFileAsync(failedPath, 'utf8')
        ])

        const pendingItems = JSON.parse(rawPending);
        const actions = JSON.parse(rawActions);
        const completedItems = JSON.parse(rawCompleted);
        const failedItems = JSON.parse(rawFailed);

        if (Array.isArray(pendingItems) && !pendingItems.length) return; 
        const priorityList = {0: [], 1: [], 2: []};
        for (let i = 0; i < pendingItems.length;  i++) {
            const { priority, user_id } = pendingItems[i];
            if (priority in priorityList) {
                priorityList[priority].push(pendingItems[i]);
            }
        }

        const sorted = Object.keys(priorityList).sort((a,b) => b - a);

        for (let i = 0; i < sorted.length; i++) {
            const priority = sorted[i];
            for (let j = 0; j < priorityList[priority].length; j++) {
                const user = priorityList[priority][j];
                const { total_seats, seats_reserved } = actions;
                if (seats_reserved < total_seats) {
                    user.status = 'RESERVED';
                    actions['seats_reserved']++;
                    completedItems.push(user);
                } else {
                    user.status = 'NOT_RESERVED';
                    failedItems.push(user);
                }
            }
        }

        await writeFileAsync(pendingPath, JSON.stringify([], null, 2), 'utf8');
        await writeFileAsync(actionPath, JSON.stringify(actions, null, 2), 'utf8');
        await writeFileAsync(completedPath, JSON.stringify(completedItems, null, 2), 'utf8');
        await writeFileAsync(failedPath, JSON.stringify(failedItems, null, 2), 'utf8');
        console.log('Reservation Job completed...');
    } catch (error) {
        console.log(error)
    }
})

console.log('cron started...');
bookReservation.start();