import { useState } from 'react';
import { Loader2, Smartphone, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useDeviceRegistration } from '../../hooks/useDeviceRegistration';

export const DeviceRegistrationCard: React.FC = () => {
  const { devices, loading, registerDevice, deleteDevice } = useDeviceRegistration();
  const [form, setForm] = useState({ token: '', platform: 'other', deviceName: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.token.trim()) {
      toast.error('Merci de renseigner le token push.');
      return;
    }
    setSubmitting(true);
    try {
      await registerDevice({
        token: form.token.trim(),
        platform: form.platform,
        deviceName: form.deviceName.trim() || undefined
      });
      toast.success('Appareil enregistré');
      setForm({ token: '', platform: form.platform, deviceName: '' });
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Enregistrement impossible.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
      <div className="flex items-center space-x-2">
        <Smartphone className="w-5 h-5 text-primary-500" />
        <div>
          <p className="text-sm font-semibold text-secondary-900">Appareils pour notifications push</p>
          <p className="text-xs text-secondary-500">Collez ici le token généré par votre application mobile (FCM, OneSignal...).</p>
        </div>
      </div>

      <form className="grid grid-cols-1 md:grid-cols-3 gap-4" onSubmit={handleSubmit}>
        <label className="text-sm text-secondary-700">
          Token push
          <textarea
            className="mt-1 border border-gray-200 rounded-lg px-3 py-2 text-xs"
            rows={2}
            placeholder="ExponentPushToken..."
            value={form.token}
            onChange={(e) => setForm({ ...form, token: e.target.value })}
            required
          />
        </label>
        <label className="text-sm text-secondary-700">
          Plateforme
          <select
            className="mt-1 border border-gray-200 rounded-lg px-3 py-2"
            value={form.platform}
            onChange={(e) => setForm({ ...form, platform: e.target.value })}
          >
            <option value="ios">iOS</option>
            <option value="android">Android</option>
            <option value="web">Web</option>
            <option value="other">Autre</option>
          </select>
        </label>
        <label className="text-sm text-secondary-700">
          Nom de l'appareil
          <input
            className="mt-1 border border-gray-200 rounded-lg px-3 py-2"
            placeholder="iPhone 15 de Sara"
            value={form.deviceName}
            onChange={(e) => setForm({ ...form, deviceName: e.target.value })}
          />
        </label>
        <div className="md:col-span-3 flex justify-end">
          <button
            type="submit"
            className="bg-primary-500 text-white px-4 py-2 rounded-lg font-semibold hover:bg-primary-600 flex items-center"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Enregistrement
              </>
            ) : (
              'Enregistrer'
            )}
          </button>
        </div>
      </form>

      <div>
        <p className="text-sm font-semibold text-secondary-900 mb-2">Appareils enregistrés</p>
        {loading ? (
          <div className="flex items-center text-secondary-500"><Loader2 className="w-4 h-4 animate-spin mr-2" /> Chargement...</div>
        ) : devices.length === 0 ? (
          <p className="text-sm text-secondary-500">Aucun appareil enregistré pour le moment.</p>
        ) : (
          <ul className="space-y-2">
            {devices.map((device) => (
              <li key={device._id} className="border border-gray-100 rounded-xl p-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-secondary-900">
                    {device.deviceName || 'Appareil'} • {device.platform}
                  </p>
                  <p className="text-xs text-secondary-500">Dernière activité : {device.lastActiveAt ? new Date(device.lastActiveAt).toLocaleString('fr-FR') : '—'}</p>
                </div>
                <button
                  type="button"
                  className="text-secondary-400 hover:text-red-600"
                  onClick={async () => {
                    await deleteDevice(device._id);
                    toast.success('Appareil supprimé');
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default DeviceRegistrationCard;
