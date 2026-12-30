// The backend serves the sample data too. Regenerate its copy with:
//   UPDATE_SAMPLE=1 CI=true yarn test --watchAll=false sample
import fs from 'fs';
import path from 'path';
import { sampleDashboard, sampleTemporal, sampleNetwork } from './sample';

const folder = path.resolve(__dirname, '../../../../backend/sentinel/sample');

test.each([
  ['dashboard', sampleDashboard],
  ['temporal', sampleTemporal],
  ['network', sampleNetwork],
])('the backend copy of the sample %s matches the frontend', (name, data) => {
  const file = path.join(folder, `${name}.json`);
  const text = `${JSON.stringify(data)}\n`;
  if (process.env.UPDATE_SAMPLE) fs.writeFileSync(file, text);
  expect(fs.existsSync(file)).toBe(true);
  expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toEqual(JSON.parse(text));
});
