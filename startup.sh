#!/bin/bash

cd front-end-v0/spending-dashboard
npm run dev &

cd ../../server
nodemon server.js &


