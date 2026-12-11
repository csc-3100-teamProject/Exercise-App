# Exercise App
[![CI Testing](https://github.com/csc-3100-teamProject/Exercise-App/actions/workflows/node.js.yml/badge.svg)](https://github.com/csc-3100-teamProject/Exercise-App/actions/workflows/node.js.yml)

Set Up / New People Instructions:
1. Clone the repository then install all necessary prerequisite files. Then, in the backend folder create a .env file with your mongoDB URL and TOKEN_SECRET that you have created.
2. For testing, test can either be run in the main folder or in the backend and frontend folder individually with coverage or no coverage. Check each folder's package.json file for the npm script to run the test.
3. Continuous Integration is handled through GitHub Action and you can find the CI file called node.js.yml under .github/workflows. Cloud Deployment is done through Microsoft Azure and the file for it is also under .github/workflows called main_formflow.yml. Ensure you can access the Web App on Azure. We have integrated both frontend and backend into one link instead of two link because of region errors.
4. You can access the website at http://formflow-c8f8crdtadajebea.westus-01.azurewebsites.net.
5. Style Guide: 
  The style guide we will use for now is based on the
  default configuration of prettier which is

  {"trailingComma": "es5",

  "tabWidth": 4,

  "semi": false,

  "singleQuote": true
  }
  and the React/JavaScript style guide: https://airbnb.io/javascript/react/.
  For setting up prettier on VsCode follow: https://blog.yogeshchavan.dev/automatically-format-code-on-file-save-in-visual-studio-code-using-  prettier
  and for IntellJi follow: https://www.jetbrains.com/help/idea/prettier.html#prettier_before_you_start.
5. For MongoDB, make sure to run npm install dotenv on local machine if you haven't yet.

Document Links:
Figma Link: https://www.figma.com/design/jAqtuf2LdNPl0aFrx7bWu9/Workout-Planner...?node-id=16-8&t=e4mua9m2qi1CbeiV-1

Access Website at http://formflow-c8f8crdtadajebea.westus-01.azurewebsites.net.

## Running tests locally

From the repository root, install dependencies with `npm ci` if you have not already done so.

```bash
# Backend Jest tests and coverage
npm run testCoverage --workspace=backend -- --runInBand

# Frontend Jest tests and coverage
npm run testCoverage --workspace=react-frontend -- --runInBand

# Cypress browser and API acceptance tests
npm run test:acceptance --workspace=react-frontend
```

Check `% Branch` in the `All files` row of each Jest report. The target is at least 80% for both packages.

Cypress starts the frontend and backend and uses a temporary test database. You do not need to start the app or MongoDB separately. The full suite has two browser scenarios, one GET API scenario, and one POST API scenario.
