from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse
import json

term=dict(id='20261',name='2026 秋季',start_date='2026-09-01',end_date='2027-01-18',weeks=18,current=True)
lesson=dict(weekday=2,weeks=[1,2], start_period=1,end_period=2,teacher='张老师',location='东九')
review=dict(id='0123456789abcdef01234567',rating='很赞',content='联调课程评价',author='匿名同学',anonymous=True,final_exam_intel=False,likes=1,reply_count=1,time='2026-12-01T00:00:00Z')
detail=dict(name='数据库系统',teacher='张老师',quality=1.5,credit=3,review_count=1,completion_count=12,ratings={'很赞':1},reviews=[review])
page=lambda items: dict(items=items,total=len(items),page=1,page_size=10,has_more=False)
class Server(BaseHTTPRequestHandler):
 def send(self, data, code=200):
  self.send_response(code)
  self.send_header('Content-Type','application/json')
  self.end_headers()
  self.wfile.write(json.dumps(data).encode())
 def do_GET(self):
  path=urlparse(self.path).path
  served={
   '/v1/me':dict(nickname='联调用户'),
   '/v1/schedule/terms':dict(terms=[term,dict(term,id='20252',name='2026 春季',current=False)]),
   '/v1/schedule/terms/20261':dict(term,courses=[dict(name='数据库系统',custom=False,lessons=[lesson])],events=[dict(name='课程答疑',date='2026-12-11',period=5)]),
   '/v1/schedule/terms/20252':dict(term,id='20252', name='2026 春季',current=False,courses=[],events=[]),
   '/v1/me/courses/completed':page([dict(name='测试已修课程',teacher='王老师',term='20252',type='me',matched=True)]),
   '/v1/courses/search':page([detail, dict(detail,teacher='李老师')]),
   '/v1/courses/detail':detail,
   '/v1/courses/reviews/'+review['id']:dict(review,replies=[dict(id='reply-1',author='答疑同学',content='联调评价回复',replies=[])]),
   '/v1/wiki/search':page([dict(id='wiki-1',title='数据库系统试卷',url='https://wiki.hust.example/pages/one',updated_at='2026-12-01T00:00:00Z',tags=['数据库系统'])]),
   '/v1/hot/posts':page([dict(id='hot-1',title='联调校园热点',content='校园活动',publisher=dict(nickname='校园组织'),publish_time='2026-12-01T00:00:00Z')]),
  }
  key=self.headers.get('Authorization','')
  if not key.endswith('fixture-key-12345'):
   self.send({'error':{'code':'unauthorized','message':'invalid key'}},401)
  elif path in served:
   self.send(served[path])
  else:
   self.send({'error':{'code':'not_found','message':'no fixture'}},404)
 def do_POST(self):
  if self.path!='/chat/completions':
   self.send({},404)
   return
  request=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
  text=request['messages'][-1]['content']
  if request.get('response_format'):
   content=json.dumps(dict(candidates=[dict(field='weeklyHours',value=5,evidence='每周能投入 5 小时')] if '每周能投入 5 小时' in text else []))
  else:
   content='联调 AI 回答：请核对学院的正式细则。'
  self.send(dict(choices=[dict(message=dict(role='assistant',content=content))]))
ThreadingHTTPServer(('127.0.0.1', 18082),Server).serve_forever()
