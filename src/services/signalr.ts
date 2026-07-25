import * as signalR from '@microsoft/signalr';
import { API_BASE_URL } from './api';


export const createSignalRConnection = (token?: string): signalR.HubConnection => {
  const hubUrl = `${API_BASE_URL}/hubs/chat`;

  const options: signalR.IHttpConnectionOptions = {
    skipNegotiation: false,
    transport: signalR.HttpTransportType.WebSockets | signalR.HttpTransportType.LongPolling,
    withCredentials: true,
  };

  if (token) {
    options.accessTokenFactory = () => token;
  }

  return new signalR.HubConnectionBuilder()
    .withUrl(hubUrl, options)
    .withAutomaticReconnect()
    .configureLogging(signalR.LogLevel.Warning)
    .build();
};
