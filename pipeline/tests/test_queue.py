import httpx
import respx

from radar import queue


@respx.mock
def test_pull_sigue_el_cursor_y_ordena_por_pedidos(monkeypatch):
    for k, v in {"CF_ACCOUNT_ID": "a", "CF_KV_NAMESPACE": "n", "CF_API_TOKEN": "t"}.items():
        monkeypatch.setenv(k, v)
    pages = [
        {"result": [{"name": "q:aretes", "metadata": {"n": 1, "text": "Aretes"}}], "result_info": {"cursor": "c2"}},
        {"result": [{"name": "q:cafe de olla", "metadata": {"n": 5, "text": "Café de olla"}}, {"name": "q:viejo"}], "result_info": {"cursor": ""}},
    ]
    respx.get(url__regex=r".*/keys.*").mock(side_effect=[httpx.Response(200, json=p) for p in pages])
    assert queue.pull() == [("cafe de olla", "Café de olla"), ("aretes", "Aretes"), ("viejo", "viejo")]
