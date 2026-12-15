// Push the built site (dist/) to the gh-pages branch, which GitHub Pages serves.
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const run = (cmd, cwd = 'dist') => execSync(cmd, { cwd, stdio: 'inherit' });
const remote = execSync('git remote get-url origin').toString().trim();

writeFileSync('dist/.nojekyll', '');
run('git init -q -b gh-pages');
run('git add -A');
run('git -c user.name="deploy" -c user.email="deploy@localhost" commit -q -m "Deploy site"');
run(`git push -f "${remote}" gh-pages`);
console.log('Deployed to gh-pages.');
