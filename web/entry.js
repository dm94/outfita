import { AppRegistry } from 'react-native';
import App from '../src/app/App';
import { name as appName } from '../app.json';

AppRegistry.registerComponent(appName, () => App);

function getRootTag() {
  const existing = document.getElementById('root');
  if (existing) {
    return existing;
  }

  const created = document.createElement('div');
  created.id = 'root';
  document.body.appendChild(created);
  return created;
}

AppRegistry.runApplication(appName, { rootTag: getRootTag() });
