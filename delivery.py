"""One visit per message. SMS is enabled explicitly on the master's local server."""
import http.client
import json
import os
import re
import secrets
import threading
import time
from urllib.parse import urlencode, urlsplit


def notice(day, job):
    date = day[8:10] + '.' + day[5:7]
    proposal = job['proposal']
    minutes = proposal['time'] if proposal else job['start']
    clock = f'{minutes//60:02}:{minutes%60:02}'
    if proposal:
        return f'OnHome. Мастер предлагает перенести визит {date} на {clock}. Подтвердите время или попросите перезвонить.'
    if job['reply'] and not job['reply']['accepted']:
        return 'OnHome. Мастер получил вашу просьбу перезвонить. Время визита уточняется.'
    return f'OnHome. Подтвердите, пожалуйста, что будете на месте {date} в {clock}.'


class SmsGateway:
    """The API key is server-only. Never accept arbitrary message text or URLs from a client."""
    def __init__(self):
        self.api_id = os.environ.get('ONHOME_SMS_API_ID', '').strip()
        self.master_code = os.environ.get('ONHOME_MASTER_CODE', '')
        self.origin = os.environ.get('ONHOME_PUBLIC_URL', '').rstrip('/')
        if not self.api_id or len(self.master_code) < 16 or self.master_code == self.api_id:
            raise ValueError('Укажите ONHOME_SMS_API_ID и отдельный ONHOME_MASTER_CODE от 16 символов.')
        url = urlsplit(self.origin)
        if (url.scheme != 'https' or not url.hostname or url.username or url.password or
                not re.fullmatch(r'https://[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?::[0-9]+)?', self.origin)):
            raise ValueError('ONHOME_PUBLIC_URL должен содержать HTTPS-адрес сайта без пути.')
        self.lock = threading.Lock()
        self.recent = {}

    def send(self, code, number, text):
        if not isinstance(code, str) or not secrets.compare_digest(code.encode(), self.master_code.encode()):
            raise ValueError('Проверьте код мастера.')
        # Keep the cooldown after a timeout as the provider may already have the SMS.
        now = time.monotonic()
        with self.lock:
            self.recent = {p:t for p,t in self.recent.items() if now - t < 60}
            if number in self.recent or len(self.recent) >= 10:
                raise ValueError('Повторная отправка SMS доступна через минуту.')
            self.recent[number] = now
        digits = number[1:]
        body = urlencode({'api_id': self.api_id, 'to': digits, 'msg': text, 'json': 1})
        conn = http.client.HTTPSConnection('sms.ru', timeout=8)
        try:
            conn.request('POST', '/sms/send', body, {'Content-Type':'application/x-www-form-urlencoded'})
            response = conn.getresponse()
            if response.status != 200:
                raise OSError()
            result = json.loads(response.read(65536))
            destination = result.get('sms', {}).get(digits, {})
            accepted = result.get('status') == 'OK' and destination.get('status') == 'OK' and destination.get('sms_id')
        except (OSError, http.client.HTTPException, ValueError, AttributeError):
            raise ValueError('Отправка SMS не подтверждена. Проверьте историю в SMS.ru перед повтором.') from None
        finally:
            conn.close()
        if not accepted:
            raise ValueError('SMS.ru не принял сообщение. Проверьте номер и настройки сервиса.')
