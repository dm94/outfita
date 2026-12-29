import { AppRegistry } from 'react-native';
import IconsDemo from './icons-demo';
import { name as appName } from '../app.json';

AppRegistry.registerComponent(appName, () => IconsDemo);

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
