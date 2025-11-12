import React, { useEffect, useMemo, useState } from 'react';
import { MessageSquare, Search, Send, Users, Loader2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import DeviceRegistrationCard from './DeviceRegistrationCard';

interface UserSummary {
  _id: string;
  firstName: string;
  lastName: string;
  email?: string;
  role: 'admin' | 'kine' | 'patient' | 'doctor';
}

interface ConversationSummary {
  _id: string;
  subject?: string;
  participants: Array<{ user: UserSummary; role: string }>;
  patient?: UserSummary;
  kine?: UserSummary;
  lastMessage?: string;
  lastMessageAt?: string;
  lastSender?: UserSummary;
  unread: boolean;
}

interface MessageItem {
  _id: string;
  conversation: string;
  sender: UserSummary;
  content: string;
  createdAt: string;
  readBy: string[];
}

interface MessagingCenterProps {
  context: 'admin' | 'kine';
}

const ConversationList: React.FC<{
  conversations: ConversationSummary[];
  selectedId?: string;
  onSelect: (conversation: ConversationSummary) => void;
  loading: boolean;
}> = ({ conversations, selectedId, onSelect, loading }) => {
  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-secondary-500">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  if (!conversations.length) {
    return (
      <div className="flex flex-col items-center justify-center text-center mt-12 text-secondary-500">
        <MessageSquare className="w-10 h-10 mb-3" />
        <p className="font-medium">Aucune conversation</p>
        <p className="text-sm">Sélectionnez un patient pour démarrer un échange.</p>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {conversations.map((conversation) => {
        const partner = conversation.participants.find((participant) => participant.user.role !== 'admin');
        const name = partner ? `${partner.user.firstName} ${partner.user.lastName}` : 'Conversation';

        return (
          <li key={conversation._id}>
            <button
              type="button"
              onClick={() => onSelect(conversation)}
              className={`w-full text-left p-3 rounded-xl border transition-all ${
                conversation._id === selectedId
                  ? 'border-primary-500 bg-primary-50'
                  : 'border-gray-200 hover:border-primary-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-secondary-900">{name}</p>
                  {conversation.subject && (
                    <p className="text-xs text-secondary-500">{conversation.subject}</p>
                  )}
                </div>
                {conversation.unread && (
                  <span className="text-xs bg-primary-500 text-white px-2 py-0.5 rounded-full">Nouveau</span>
                )}
              </div>
              {conversation.lastMessage && (
                <p className="text-sm text-secondary-600 mt-1 line-clamp-2">{conversation.lastMessage}</p>
              )}
              {conversation.lastMessageAt && (
                <p className="text-xs text-secondary-400 mt-1">
                  {new Date(conversation.lastMessageAt).toLocaleString('fr-FR')}
                </p>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
};

const MessageThread: React.FC<{
  messages: MessageItem[];
  currentUserId?: string;
}> = ({ messages, currentUserId }) => (
  <div className="space-y-3">
    {messages.map((message) => {
      const isMine = message.sender?._id === currentUserId;
      return (
        <div
          key={message._id}
          className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
        >
          <div
            className={`max-w-[75%] rounded-2xl p-3 text-sm shadow-sm ${
              isMine ? 'bg-primary-500 text-white rounded-br-none' : 'bg-gray-100 text-secondary-900 rounded-bl-none'
            }`}
          >
            <p className="font-medium text-xs opacity-75">
              {message.sender?.firstName} {message.sender?.lastName}
            </p>
            <p className="mt-1 whitespace-pre-line break-words">{message.content}</p>
            <p className="text-[11px] opacity-70 mt-2">
              {new Date(message.createdAt).toLocaleString('fr-FR')}
            </p>
          </div>
        </div>
      );
    })}
  </div>
);

export const MessagingCenter: React.FC<MessagingCenterProps> = ({ context }) => {
  const { apiClient, user } = useAuth();
  const currentUserId = (user as { _id?: string } | undefined)?._id || user?.id;
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<ConversationSummary | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [composer, setComposer] = useState('');
  const [creatingConversation, setCreatingConversation] = useState(false);
  const [patients, setPatients] = useState<UserSummary[]>([]);
  const [kines, setKines] = useState<UserSummary[]>([]);
  const [newConversation, setNewConversation] = useState<{ patientId: string; kineId: string; subject: string; initialMessage: string }>(
    { patientId: '', kineId: '', subject: '', initialMessage: '' }
  );

  const fetchConversations = async () => {
    try {
      setLoadingConversations(true);
      const response = await apiClient.get('/messages/conversations');
      const list = response.data?.data || [];
      setConversations(list);
      if (selectedConversation) {
        const updated = list.find((conversation) => conversation._id === selectedConversation._id);
        if (updated) {
          setSelectedConversation(updated);
        }
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Impossible de charger les conversations.');
    } finally {
      setLoadingConversations(false);
    }
  };

  const fetchMessages = async (conversationId: string) => {
    try {
      setLoadingMessages(true);
      const response = await apiClient.get(`/messages/conversations/${conversationId}/messages`);
      setMessages(response.data?.data || []);
      await apiClient.post(`/messages/conversations/${conversationId}/read`);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Impossible de charger les messages.');
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    fetchConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredConversations = useMemo(() => {
    if (!searchTerm.trim()) return conversations;
    const term = searchTerm.toLowerCase();
    return conversations.filter((conversation) => {
      const names = conversation.participants
        .map((participant) => `${participant.user.firstName} ${participant.user.lastName}`)
        .join(' ') + (conversation.subject || '');
      return names.toLowerCase().includes(term);
    });
  }, [conversations, searchTerm]);

  const handleSelectConversation = (conversation: ConversationSummary) => {
    setSelectedConversation(conversation);
    fetchMessages(conversation._id);
  };

  const handleSendMessage = async () => {
    if (!selectedConversation || !composer.trim()) return;
    try {
      const response = await apiClient.post(`/messages/conversations/${selectedConversation._id}/messages`, {
        content: composer.trim()
      });
      setMessages((prev) => [...prev, response.data.data]);
      setComposer('');
      fetchConversations();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Impossible d\'envoyer le message.');
    }
  };

  const fetchDirectory = async () => {
    try {
      const [patientsRes, kinesRes] = await Promise.all([
        apiClient.get('/users?role=patient&limit=200'),
        apiClient.get('/users/role/kines')
      ]);
      setPatients(patientsRes.data?.users || []);
      setKines(kinesRes.data?.data || kinesRes.data?.kines || []);
    } catch (error) {
      console.error('Directory fetch failed', error);
    }
  };

  useEffect(() => {
    if (context === 'admin') {
      fetchDirectory();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context]);

  const canStartConversation = context === 'admin';

  return (
    <div className="space-y-6">
      <header className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-primary-500 font-semibold">Messagerie sécurisée</p>
          <h1 className="text-2xl font-bold text-secondary-900">
            {context === 'admin' ? 'Communication Patients / Kinés' : 'Mes échanges patients'}
          </h1>
          <p className="text-secondary-600 text-sm">Historique et envoi en temps réel de messages avec notifications.</p>
        </div>
        <div className="flex items-center space-x-3">
          <div className="relative">
            <Search className="w-4 h-4 text-secondary-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className="border border-gray-200 rounded-lg pl-9 pr-3 py-2 text-sm"
              placeholder="Rechercher une conversation"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 min-h-[620px]">
        <aside className="bg-white border border-gray-200 rounded-2xl p-4 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <Users className="w-5 h-5 text-primary-500" />
              <span className="text-sm font-semibold text-secondary-900">Conversations</span>
            </div>
            <button
              type="button"
              onClick={fetchConversations}
              className="text-xs text-primary-600 hover:underline"
            >
              Rafraîchir
            </button>
          </div>
          <div className="flex-1 overflow-auto">
            <ConversationList
              conversations={filteredConversations}
              selectedId={selectedConversation?._id}
              onSelect={handleSelectConversation}
              loading={loadingConversations}
            />
          </div>
        </aside>

        <section className="lg:col-span-2 bg-white border border-gray-200 rounded-2xl p-6 flex flex-col space-y-4 min-h-[620px]">
          {selectedConversation ? (
            <>
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div>
                  <p className="font-semibold text-secondary-900">Conversation</p>
                  <p className="text-sm text-secondary-500">
                    {selectedConversation.participants
                      .filter((participant) => participant.user._id !== user?._id)
                      .map((participant) => `${participant.user.firstName} ${participant.user.lastName}`)
                      .join(', ')}
                  </p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto bg-gray-50 rounded-2xl p-4">
                {loadingMessages ? (
                  <div className="flex items-center justify-center h-full text-secondary-500">
                    <Loader2 className="w-5 h-5 animate-spin" />
                  </div>
                ) : (
                  <MessageThread messages={messages} currentUserId={currentUserId} />
                )}
              </div>

              <div className="border-t border-gray-100 pt-4">
                <div className="flex items-center space-x-3">
                  <textarea
                    className="flex-1 border border-gray-200 rounded-2xl px-4 py-3 text-sm"
                    rows={2}
                    placeholder="Écrire un message..."
                    value={composer}
                    onChange={(e) => setComposer(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={handleSendMessage}
                    className="bg-primary-500 text-white p-3 rounded-full hover:bg-primary-600 disabled:opacity-50"
                    disabled={!composer.trim()}
                    title="Envoyer"
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center text-secondary-500 flex-1">
              <MessageSquare className="w-10 h-10 mb-3" />
              <p>Sélectionnez une conversation pour commencer.</p>
            </div>
          )}
        </section>
      </div>

      {canStartConversation && (
        <section className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-5 h-5 text-secondary-500" />
            <h2 className="text-lg font-semibold text-secondary-900">Nouvelle conversation</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="text-sm text-secondary-700">
              Patient
              <select
                className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2"
                value={newConversation.patientId}
                onChange={(e) => setNewConversation((prev) => ({ ...prev, patientId: e.target.value }))}
              >
                <option value="">Sélectionner</option>
                {patients.map((patient) => (
                  <option key={patient._id} value={patient._id}>
                    {patient.firstName} {patient.lastName}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm text-secondary-700">
              Kiné
              <select
                className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2"
                value={newConversation.kineId}
                onChange={(e) => setNewConversation((prev) => ({ ...prev, kineId: e.target.value }))}
              >
                <option value="">Sélectionner</option>
                {kines.map((kine) => (
                  <option key={kine._id} value={kine._id}>
                    {kine.firstName} {kine.lastName}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm text-secondary-700">
              Sujet (optionnel)
              <input
                type="text"
                className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2"
                value={newConversation.subject}
                onChange={(e) => setNewConversation((prev) => ({ ...prev, subject: e.target.value }))}
              />
            </label>
          </div>
          <label className="text-sm text-secondary-700">
            Premier message
            <textarea
              className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2"
              rows={3}
              value={newConversation.initialMessage}
              onChange={(e) => setNewConversation((prev) => ({ ...prev, initialMessage: e.target.value }))}
              placeholder="Décrivez le contexte pour le patient et le kiné"
            />
          </label>
          <button
            type="button"
            className="bg-secondary-900 text-white px-5 py-2.5 rounded-lg font-semibold hover:bg-secondary-800 disabled:opacity-50"
            onClick={async () => {
              if (!newConversation.patientId || !newConversation.kineId) {
                toast.error('Sélectionnez un patient et un kiné.');
                return;
              }
              setCreatingConversation(true);
              try {
                const response = await apiClient.post('/messages/conversations', newConversation);
                toast.success('Conversation créée');
                setNewConversation({ patientId: '', kineId: '', subject: '', initialMessage: '' });
                setConversations((prev) => [response.data.data, ...prev]);
              } catch (error: any) {
                toast.error(error.response?.data?.message || 'Impossible de créer la conversation.');
              } finally {
                setCreatingConversation(false);
              }
            }}
            disabled={creatingConversation}
          >
            {creatingConversation ? 'Création...' : 'Créer'}
          </button>
        </section>
      )}

      <DeviceRegistrationCard />
    </div>
  );
};

export default MessagingCenter;
