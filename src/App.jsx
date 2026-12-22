import SceneCanvas from './components/SceneCanvas';
import Interface from './components/Interface';
import LoadingVeil from './components/LoadingVeil';
import PersonalizeModal from './components/PersonalizeModal';

export default function App() {
  return (
    <main className="app-shell">
      <SceneCanvas />
      <Interface />
      <PersonalizeModal />
      <LoadingVeil />
    </main>
  );
}
